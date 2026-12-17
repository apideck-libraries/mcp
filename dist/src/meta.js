// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
/**
 * Tiered Discovery meta-tools.
 *
 * Four pure handler factories — `list_tools`, `describe_tool_input`,
 * `execute_tool`, `list_scopes` — plus the shared filter/index helpers
 * (`filterTools`, `buildDomainIndex`) consumed by `list_tools`.
 *
 * Budget B SLO: every `list_tools` response must encode under 1300 tokens
 * (`Math.ceil(bytes/4)` via `TextEncoder`). Enforced by the probe cases at
 * the bottom of `src/meta.test.ts` and tuned via {@link LIST_TOOLS_CAP}.
 */
import { McpError } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { isResourceSupported } from './capabilities.js';
import { captureRejectedCall, wrapHandlerWithAnalytics } from './analytics.js';
import { RuntimeError } from './types.js';
import { matchesSearchTerms } from './search-filter.js';
import { contextStorage } from './tools.js';
/**
 * Maximum tools returned by `list_tools` in a single response. Tied to the
 * Budget B SLO (a list_tools page must fit under 1300 tokens). Tuned by the
 * Budget B probe (`src/meta.test.ts`) on 2026-04-25 against the 330-tool
 * Apideck surface — at cap 80 the accounting domain measures 1954 tokens; at
 * cap 50 it stays under the budget. Do not change without re-running the probe.
 */
export const LIST_TOOLS_CAP = 50;
const DOMAIN_INDEX_HINT = 'Call list_tools(domain=X) or list_tools(search_terms=[...])';
const NARROW_HINT = 'Pass search_terms=[...] to narrow';
const sortByName = (arr) => [...arr].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
const uniqueSortedDomains = (tools) => {
    const set = new Set();
    for (const t of tools)
        set.add(t.domain);
    return [...set].sort();
};
/**
 * Domain index for the no-args `list_tools` shape.
 *
 * Returns one entry per unique `tool.domain`, sorted count-descending with
 * alphabetical tie-break. `hint` is always the literal discovery prompt.
 */
export const buildDomainIndex = (tools) => {
    const counts = new Map();
    for (const t of tools) {
        counts.set(t.domain, (counts.get(t.domain) ?? 0) + 1);
    }
    const domains = [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => {
        if (b.count !== a.count)
            return b.count - a.count;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    return { total: tools.length, domains, hint: DOMAIN_INDEX_HINT };
};
/**
 * Filter the tool array for `list_tools` calls with at least one of
 * `domain` / `search_terms` / `scope`.
 *
 * Filter chain: scope → domain → search_terms → sort by `name` → cap at
 * {@link LIST_TOOLS_CAP}. `search_terms` is case-insensitive substring AND
 * across `name` + `description`. Hint rules: zero matches → list valid
 * domains from the FULL tool array; truncated by cap → narrow prompt;
 * otherwise omitted.
 */
export const filterTools = (tools, opts) => {
    let filtered = [...tools];
    if (opts.scope !== undefined) {
        filtered = filtered.filter((t) => t.scope === opts.scope);
    }
    if (opts.domain !== undefined) {
        filtered = filtered.filter((t) => t.domain === opts.domain);
    }
    const terms = opts.search_terms !== undefined && opts.search_terms.length > 0
        ? opts.search_terms
        : null;
    if (terms !== null) {
        filtered = filtered.filter((t) => matchesSearchTerms(t, terms));
    }
    const sorted = sortByName(filtered);
    const total = sorted.length;
    const shown = Math.min(total, LIST_TOOLS_CAP);
    const slice = sorted.slice(0, LIST_TOOLS_CAP);
    const summaries = slice.map((t) => {
        const full = t.description ?? '';
        const firstSection = full.split('\n\n')[0] ?? '';
        return {
            name: t.name,
            description: firstSection,
            domain: t.domain,
        };
    });
    let hint;
    if (total === 0) {
        hint = `Valid domains: ${uniqueSortedDomains(tools).join(', ')}`;
    }
    else if (shown < total) {
        hint = NARROW_HINT;
    }
    return hint === undefined
        ? { total, shown, tools: summaries }
        : { total, shown, tools: summaries, hint };
};
const jsonText = (payload) => ({
    content: [{ type: 'text', text: JSON.stringify(payload) }],
});
/**
 * Longest time a call waits for connector detection. After it, the call goes
 * on as if nothing was detected (fail-open, as before detection existed). The
 * lookup itself keeps running and fills the cache for the next call.
 */
export const CONSUMER_DETECTION_BUDGET_MS = 1_500;
const detectWithinBudget = async (resolve, consumerId, budgetMs) => {
    let timer;
    const timeout = new Promise((done) => {
        // Not unref'd: the finally block always clears it, and an unref'd timer
        // lets Node 20 end the event loop while the race is still pending.
        timer = setTimeout(() => done(null), budgetMs);
    });
    try {
        return await Promise.race([resolve(consumerId).catch(() => null), timeout]);
    }
    finally {
        clearTimeout(timer);
    }
};
/**
 * Factory for the `list_tools` meta-tool handler.
 *
 * No filter args → `buildDomainIndex` (count-by-domain). Any of `domain`,
 * `search_terms`, `scope` set → `filterTools`. Server pre-filters `tools`
 * by `opts.scopes` + `opts.allowedTools` before calling this factory; the
 * `scope` arg here is an orthogonal per-call narrowing from the agent.
 *
 * Budget B SLO: every response stays under 1300 tokens. Enforced by the
 * probe in `src/meta.test.ts` against the real `tools` array.
 */
export const createListToolsHandler = (allTools, opts = {}) => {
    const { resolveCapabilities, resolveConsumerCapabilities, detectionBudgetMs = CONSUMER_DETECTION_BUDGET_MS, } = opts;
    return async (args) => {
        // Scope to the connection's supported resources when a session service_id
        // is known. Without one, detect the connectors from the session
        // consumer's callable connections. Any lookup failure resolves to null
        // and leaves the list as is.
        const store = contextStorage.getStore();
        const sessionServiceId = store?.serviceId;
        const sessionConsumerId = store?.consumerId;
        let tools = allTools;
        if (resolveCapabilities !== undefined &&
            typeof sessionServiceId === 'string' &&
            sessionServiceId !== '') {
            const caps = await resolveCapabilities(sessionServiceId);
            tools = allTools.filter((t) => isResourceSupported(t, caps));
        }
        else if (resolveConsumerCapabilities !== undefined &&
            typeof sessionConsumerId === 'string' &&
            sessionConsumerId !== '') {
            const caps = await detectWithinBudget(resolveConsumerCapabilities, sessionConsumerId, detectionBudgetMs);
            tools = allTools.filter((t) => isResourceSupported(t, caps));
        }
        const { domain, search_terms, scope } = args;
        const hasDomain = typeof domain === 'string' && domain.length > 0;
        const hasTerms = Array.isArray(search_terms) && search_terms.length > 0;
        const hasScope = typeof scope === 'string';
        if (!hasDomain && !hasTerms && !hasScope) {
            return jsonText(buildDomainIndex(tools));
        }
        const opts = {};
        if (hasDomain)
            opts.domain = domain;
        if (hasTerms)
            opts.search_terms = search_terms;
        if (hasScope)
            opts.scope = scope;
        return jsonText(filterTools(tools, opts));
    };
};
const notFoundResult = (name) => ({
    content: [{ type: 'text', text: `tool not found: ${name}. Try list_tools()` }],
    isError: true,
});
/**
 * Factory for `describe_tool_input` — emits JSON-Schema for a tool's
 * `inputSchema` via `z.toJSONSchema(schema, { unrepresentable: 'any', io:
 * 'input' })`. Unknown / empty `name` → `isError: true` text response, not
 * a thrown protocol error.
 */
export const createDescribeToolInputHandler = (tools) => {
    return (args) => {
        const { name } = args;
        const target = typeof name === 'string' ? name : '';
        if (target.length === 0) {
            return notFoundResult(target);
        }
        const tool = tools.find((t) => t.name === target);
        if (tool === undefined) {
            return notFoundResult(target);
        }
        const schema = z.toJSONSchema(tool.inputSchema, {
            unrepresentable: 'any',
            io: 'input',
        });
        return jsonText(schema);
    };
};
/**
 * Factory for `execute_tool` — single-hop dispatch to `tool.handler`. A
 * string `input` is JSON-decoded first (Claude Code sends it encoded; see
 * GH-11152), then checked against the target input schema before dispatch.
 * Validated arguments retain their original shape (no stripping/coercion). Malformed JSON → `isError`
 * before dispatch. Handler throw → `isError: true` text result with the
 * error message. `extra` (signal, requestId, authInfo) is forwarded
 * unchanged.
 *
 * When `opts.analytics` is provided, the dispatched tool is wrapped per-call
 * so the emitted `mcp_tool_called` event carries the real `tool_name` /
 * `scope` / `duration_ms` instead of the meta-tool's identity. The outer
 * `execute_tool` registration runs without analytics to avoid double-emit.
 */
export const createExecuteToolHandler = (tools, opts = {}) => {
    const { analytics, mode = 'dynamic', resolveCapabilities, resolveConsumerCapabilities, detectionBudgetMs = CONSUMER_DETECTION_BUDGET_MS, } = opts;
    return async (args, extra) => {
        const { name, input } = args;
        const target = typeof name === 'string' ? name : '';
        const tool = tools.find((t) => t.name === target);
        if (tool === undefined) {
            return notFoundResult(target);
        }
        // Every pre-dispatch rejection shares one envelope and is still tracked.
        const reject = (fields) => {
            captureRejectedCall(tool, analytics, mode);
            return { isError: true, content: [{ type: 'text', text: JSON.stringify({
                            code: 'invalid_tool_input', tool: target, ...fields,
                        }) }] };
        };
        // Claude Code transmits the `input` argument as a JSON-encoded string,
        // not an object. Decode it before dispatch — otherwise the generated
        // handler's `{ ...args }` spreads the string into character-index keys
        // and silently drops every named param (filter, body, path, …). GH-11152.
        let resolvedInput = input;
        if (typeof input === 'string') {
            try {
                resolvedInput = JSON.parse(input);
            }
            catch {
                return reject({ path: 'input', message: 'Invalid JSON input; no API call was made.' });
            }
        }
        if (resolvedInput === undefined)
            resolvedInput = {};
        // Tool args must be an object; a primitive/array/null (including one
        // decoded from a string) would be spread into garbage by the handler.
        if (resolvedInput === null || typeof resolvedInput !== 'object' || Array.isArray(resolvedInput)) {
            return reject({
                path: 'input',
                message: 'Expected an arguments object. Fetch describe_tool_input for this tool.',
            });
        }
        // Catch common accidental body wrappers even for all-optional schemas.
        const shape = tool.inputSchema instanceof z.ZodObject ? tool.inputSchema.shape : {};
        const wrapper = ['invoice', 'body', 'request'].find(key => Object.hasOwn(resolvedInput, key) && !Object.hasOwn(shape, key));
        if (wrapper) {
            return reject({
                path: `input.${wrapper}`,
                message: 'Unexpected wrapper. Put the described arguments directly in input; no API call was made.',
                next_action: 'describe_tool_input',
            });
        }
        // Identity overrides are runtime arguments, not request body fields.
        // Keep path identities in the schema so their required checks still apply.
        const schemaInput = { ...resolvedInput };
        for (const key of ['consumer_id', 'service_id']) {
            if (!Object.hasOwn(shape, key) && Object.hasOwn(schemaInput, key)) {
                if (typeof schemaInput[key] !== 'string') {
                    return reject({
                        path: `input.${key}`,
                        message: 'Identity overrides must be strings; no API call was made.',
                    });
                }
                delete schemaInput[key];
            }
        }
        // Non-strict write schemas (batch adds, uploads) would let zod drop
        // unknown keys during validation while the handler still sent them as
        // body fields. Reject them, as strict single-record writes already do.
        if (tool.scope !== 'read' && tool.inputSchema instanceof z.ZodObject) {
            const unknown = Object.keys(schemaInput).filter(key => !Object.hasOwn(shape, key));
            if (unknown.length > 0) {
                return reject({
                    issues: unknown.map(key => ({ path: `input.${key}`, code: 'unrecognized_keys' })),
                    message: 'Arguments do not match the tool schema; no API call was made.',
                    next_action: 'describe_tool_input',
                });
            }
        }
        const validation = await tool.inputSchema.safeParseAsync(schemaInput);
        if (!validation.success) {
            return reject({
                issues: validation.error.issues.map(issue => ({
                    path: ['input', ...issue.path].join('.'), code: issue.code,
                })),
                message: 'Arguments do not match the tool schema; no API call was made.',
                next_action: 'describe_tool_input',
            });
        }
        // A locked session refuses a differing per-call identity in dispatch
        // (dispatchHandler). Skip the capability lookup for such a call, so the
        // refusal makes no Vault or connector request.
        const lockedStore = contextStorage.getStore();
        const lockedInput = resolvedInput;
        const refusedOverride = lockedStore?.lockIdentity === true &&
            [
                [lockedInput.service_id, lockedStore.serviceId],
                [lockedInput.consumer_id, lockedStore.consumerId],
            ].some(([value, locked]) => typeof value === 'string' && value !== '' && value !== locked);
        // Refuse a call the connection's connector cannot serve, before any
        // downstream request. Effective service id mirrors dispatchHandler.
        if (tool.resource !== undefined && !refusedOverride) {
            const store = lockedStore;
            const callInput = lockedInput;
            const unlocked = store?.lockIdentity !== true;
            const serviceArg = callInput.service_id;
            const serviceId = unlocked && typeof serviceArg === 'string' && serviceArg !== ''
                ? serviceArg
                : store?.serviceId;
            const consumerArg = callInput.consumer_id;
            const consumerId = unlocked && typeof consumerArg === 'string' && consumerArg !== ''
                ? consumerArg
                : store?.consumerId;
            let caps = null;
            let detectedServiceId;
            if (typeof serviceId === 'string' && serviceId !== '') {
                if (resolveCapabilities !== undefined) {
                    caps = await resolveCapabilities(serviceId);
                    detectedServiceId = serviceId;
                }
            }
            else if (resolveConsumerCapabilities !== undefined &&
                typeof consumerId === 'string' &&
                consumerId !== '') {
                caps = await detectWithinBudget(resolveConsumerCapabilities, consumerId, detectionBudgetMs);
            }
            if (!isResourceSupported(tool, caps)) {
                const connectorText = detectedServiceId !== undefined
                    ? `The connector for service_id "${detectedServiceId}"`
                    : `The consumer's ${tool.resource.api} connector`;
                return reject({
                    code: 'unsupported_resource',
                    ...(detectedServiceId !== undefined
                        ? { service_id: detectedServiceId }
                        : {}),
                    unified_api: tool.resource.api,
                    resource: tool.resource.id,
                    message: `${connectorText} does not support ${tool.resource.api} resource "${tool.resource.id}". This is not an empty result; no API call was made.`,
                    next_action: 'list_tools',
                });
            }
        }
        const dispatchTool = analytics
            ? wrapHandlerWithAnalytics(tool, analytics, mode)
            : tool;
        try {
            return await dispatchTool.handler(resolvedInput, extra);
        }
        catch (err) {
            if (err instanceof McpError)
                throw err;
            // A connector 4xx/5xx surfaces as RuntimeError carrying the downstream
            // status + body (runtime.ts). Forward both — mirroring the success-path
            // shape in tools.ts — so callers see the real `detail.error` instead of a
            // bare "HTTP <status>". Runtime failures without a status (network error,
            // loop exhausted) keep returning the plain message. GH-11245.
            if (err instanceof RuntimeError && err.code === 'unsupported_resource') {
                return {
                    content: [
                        {
                            type: 'text',
                            text: JSON.stringify({
                                code: err.code,
                                message: err.message,
                                status: err.status,
                                body: err.body,
                            }),
                        },
                    ],
                    isError: true,
                };
            }
            if (err instanceof RuntimeError && err.status !== undefined) {
                return {
                    content: [
                        { type: 'text', text: JSON.stringify({ status: err.status, body: err.body }) },
                    ],
                    isError: true,
                };
            }
            const message = err instanceof Error ? err.message : String(err);
            return {
                content: [{ type: 'text', text: message }],
                isError: true,
            };
        }
    };
};
// Legacy parity: literal must remain ['read','write','destructive'] in this
// exact order. Do not reuse SCOPES tuple from types.ts — coupling the legacy
// contract to the enum risks future reordering breaking parity.
const LIST_SCOPES_LITERAL = ['read', 'write', 'destructive'];
/**
 * Factory for `list_scopes` — returns the legacy parity literal
 * `['read','write','destructive']`, narrowed to `allowed` when the session
 * restricts scopes (e.g. `?scopes=` or the Vault session token default).
 * Order is contractually fixed; do NOT reuse {@link SCOPES} from `types.ts`.
 */
export const createListScopesHandler = (allowed) => {
    const scopes = allowed === undefined
        ? LIST_SCOPES_LITERAL
        : LIST_SCOPES_LITERAL.filter((s) => allowed.includes(s));
    return () => jsonText(scopes);
};
//# sourceMappingURL=meta.js.map