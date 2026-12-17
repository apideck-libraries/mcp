// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
/**
 * MCP server factory.
 *
 * `dynamic` mode registers the four Tiered Discovery meta-tools
 * (`list_tools`, `describe_tool_input`, `execute_tool`, `list_scopes`)
 * over the generated tool array, pre-filtered by `opts.scopes` and
 * `opts.allowedTools`. `static` mode registers the workflow tools plus every
 * generated endpoint tool (and the optional smoke tool), filtered by
 * `opts.scopes` and `opts.allowedTools`. `code` mode registers only `apideck_search` + `apideck_run`, over the
 * tool array pre-filtered by `opts.scopes` (not `opts.allowedTools`).
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchConsumerCapabilities, fetchSupportedResources, } from './capabilities.js';
import { createDescribeToolInputHandler, createExecuteToolHandler, createListScopesHandler, createListToolsHandler, } from './meta.js';
import { wrapHandlerWithAnalytics } from './analytics.js';
import { createRunTool } from './code-tools/run.js';
import { createApideckSearch } from './code-tools/search.js';
import { applyMtqsNormalization } from './mtqs.js';
import { registerTool } from './registrar.js';
import { isToolGranted } from './scope-grants.js';
import { createSmokeTool } from './smoke-tool.js';
import { contextStorage, tools as allTools } from './tools.js';
import { PKG_VERSION } from './version.js';
import { workflows } from './workflows/index.js';
const SCOPE_ENUM = z.enum(['read', 'write', 'destructive']);
// Resolves the endpoint tools a workflow calls, so a scope grant gates the
// workflow on its inner tools too (see isToolGranted).
const toolsByName = new Map(allTools.map((t) => [t.name, t]));
const resolveTool = (name) => toolsByName.get(name);
const filterByOpts = (items, opts) => items.filter((t) => (opts.scopes === undefined || opts.scopes.includes(t.scope)) &&
    (opts.scopeGrants === undefined ||
        isToolGranted(t, opts.scopeGrants, resolveTool)) &&
    (opts.allowedTools === undefined ||
        opts.allowedTools.includes(t.name)));
export const createServer = (opts) => {
    const version = PKG_VERSION;
    const server = new McpServer({ name: 'apideck-mcp', version }, { capabilities: { tools: {} } });
    const wrapIfAnalytics = (tool) => wrapHandlerWithAnalytics(tool, opts.analytics, opts.mode);
    const wrapWithContext = (tool) => {
        const getContext = opts.getContext;
        if (!getContext)
            return tool;
        const wrappedHandler = (args, extra) => contextStorage.run(getContext(), () => tool.handler(args, extra));
        return { ...tool, handler: wrappedHandler };
    };
    // Context wraps analytics so the analytics handler runs inside the
    // contextStorage.run frame. wrapHandlerWithAnalytics reads the store at
    // capture time to derive distinct_id from app_id:consumer_id.
    const compose = (tool) => wrapWithContext(wrapIfAnalytics(tool));
    // For meta-dispatchers (execute_tool, apideck_run) that invoke a child
    // tool — analytics is applied per-dispatch inside the factory so events
    // attribute to the real tool name, not the wrapper. Outer wrap would
    // double-emit.
    const composeNoAnalytics = (tool) => wrapWithContext(tool);
    const registerMetaTool = (name, description, inputSchema, handler, annotations, composeFn = compose) => {
        const synthetic = {
            name,
            description,
            domain: 'meta',
            scope: 'read',
            inputSchema: z.object(inputSchema),
            handler,
        };
        server.registerTool(name, { description, inputSchema, annotations }, composeFn(synthetic).handler);
    };
    // Meta-tools read a local in-process tool registry, so they are closed-world
    // (openWorldHint:false) and idempotent — except execute_tool, which
    // dispatches an arbitrary downstream Apideck call (open-world, not safe to
    // assume idempotent, and destructive unless filtering removed delete tools).
    const READ_META_ANNOTATIONS = {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
    };
    if (opts.mode === 'code') {
        // Code mode is opinionated by design: an agent always needs both
        // apideck_search (to discover endpoint methods) and apideck_run (to
        // dispatch them). Restricting either via allowedTools would break the
        // mode's utility, so opts.allowedTools and opts.smoke are intentionally
        // ignored here. opts.scopes does apply — it pre-filters the visible
        // tool array before either code-tool is constructed.
        const visibleForCode = filterByOpts(allTools, {
            ...(opts.scopes !== undefined ? { scopes: opts.scopes } : {}),
            ...(opts.scopeGrants !== undefined ? { scopeGrants: opts.scopeGrants } : {}),
        });
        registerTool(server, compose(createApideckSearch(visibleForCode)), {});
        // apideck_run dispatches arbitrary endpoint tools via the apideck.*
        // proxy — analytics is applied per-dispatch inside createRunTool so
        // each apideck.<method>() call emits an event for the real tool name.
        registerTool(server, composeNoAnalytics(createRunTool(visibleForCode, {
            ...(opts.analytics ? { analytics: opts.analytics } : {}),
            mode: opts.mode,
        })), {});
        applyMtqsNormalization(server);
        return server;
    }
    if (opts.mode === 'dynamic') {
        const visibleTools = filterByOpts(allTools, opts);
        const filteredWorkflows = filterByOpts(workflows, opts);
        const allVisible = [...visibleTools, ...filteredWorkflows];
        // Reads the session context set by wrapWithContext; without one (no
        // getContext) the lookup is skipped and the catalog stays unscoped.
        const resolveCapabilities = (serviceId) => {
            const ctx = contextStorage.getStore();
            return ctx
                ? fetchSupportedResources({ context: ctx, serviceId })
                : Promise.resolve(null);
        };
        const resolveConsumerCapabilities = (consumerId) => {
            const ctx = contextStorage.getStore();
            return ctx
                ? fetchConsumerCapabilities({ context: ctx, consumerId })
                : Promise.resolve(null);
        };
        registerMetaTool('list_tools', 'Discover Apideck tools. Call with no args for domain index; filter with domain/search_terms/scope. Scoped to the connector\'s supported resources: from service_id when set, otherwise detected from the consumer\'s connections.', {
            domain: z
                .string()
                .optional()
                .describe('Restrict results to a single tool domain (e.g. "accounting", "hris"). Omit to get the cross-domain index. Use a key returned by a prior no-arg call.'),
            search_terms: z
                .array(z.string())
                .optional()
                .describe('Case-insensitive substring terms ANDed across a tool name/description (e.g. ["invoice","create"]). Omit to list everything in the domain.'),
            scope: SCOPE_ENUM.optional().describe('Filter by mutation scope: "read" (no writes), "write" (creates/updates), or "destructive" (deletes/overwrites). Omit to include all scopes.'),
        }, createListToolsHandler(allVisible, {
            resolveCapabilities,
            resolveConsumerCapabilities,
        }), READ_META_ANNOTATIONS);
        registerMetaTool('describe_tool_input', 'Return the JSON-Schema input contract for a tool by name.', {
            name: z
                .string()
                .describe('Exact tool name to describe (e.g. "accounting-invoices-create"), as returned by list_tools.'),
        }, createDescribeToolInputHandler(allVisible), READ_META_ANNOTATIONS);
        registerMetaTool('execute_tool', 'Invoke a tool by name. `input` is validated against the target schema before dispatch.', {
            name: z
                .string()
                .describe('Exact tool name to invoke (e.g. "accounting-invoices-create"), as returned by list_tools.'),
            input: z
                .record(z.string(), z.unknown())
                .optional()
                .describe("Arguments object validated before being forwarded to the target tool. Its shape matches that tool's input schema (fetch it with describe_tool_input). Omit for tools that take no arguments."),
        }, createExecuteToolHandler(allVisible, {
            ...(opts.analytics ? { analytics: opts.analytics } : {}),
            mode: opts.mode,
            resolveCapabilities,
            resolveConsumerCapabilities,
        }), 
        // execute_tool dispatches an arbitrary downstream Apideck call: open-world,
        // and neither idempotent nor guaranteed-additive at this layer. It can
        // reach delete tools unless scopes/allowedTools filtered them all out
        // (MCP spec: destructiveHint defaults to true for non-read-only tools).
        {
            readOnlyHint: false,
            destructiveHint: allVisible.some((t) => t.scope === 'destructive'),
            idempotentHint: false,
            openWorldHint: true,
        }, composeNoAnalytics);
        registerMetaTool('list_scopes', 'Return the list of allowed MCP scopes.', {}, createListScopesHandler(opts.scopes), READ_META_ANNOTATIONS);
    }
    const smokeEnabled = opts.smoke ?? process.env.APIDECK_MCP_SMOKE === '1';
    if (smokeEnabled) {
        registerTool(server, compose(createSmokeTool(opts.mode)), {
            ...(opts.allowedTools !== undefined
                ? { allowedTools: opts.allowedTools }
                : {}),
            ...(opts.scopes !== undefined ? { scopes: opts.scopes } : {}),
            ...(opts.scopeGrants !== undefined ? { scopeGrants: opts.scopeGrants } : {}),
        });
    }
    if (opts.mode === 'static') {
        // Workflows first so they lead tools/list (tests index calls[0]).
        for (const tool of [...workflows, ...allTools]) {
            registerTool(server, compose(tool), {
                ...(opts.allowedTools !== undefined
                    ? { allowedTools: opts.allowedTools }
                    : {}),
                ...(opts.scopes !== undefined ? { scopes: opts.scopes } : {}),
                ...(opts.scopeGrants !== undefined
                    ? { scopeGrants: opts.scopeGrants, resolveTool }
                    : {}),
            });
        }
    }
    applyMtqsNormalization(server);
    return server;
};
//# sourceMappingURL=server.js.map