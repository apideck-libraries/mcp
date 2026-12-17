import type { ZodObject, ZodRawShape } from 'zod';
import type { CallToolResult, ServerNotification, ServerRequest } from '@modelcontextprotocol/sdk/types.js';
import type { RequestHandlerExtra } from '@modelcontextprotocol/sdk/shared/protocol.js';
export declare const SCOPES: readonly ["read", "write", "destructive"];
export type MCPScope = (typeof SCOPES)[number];
export type MCPMode = 'static' | 'dynamic' | 'code';
export interface ToolAnnotations {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
}
/**
 * MCP tool entry registered by the server.
 *
 * `domain` is the Tiered Discovery group key consumed by the meta-tools
 * (`list_tools`, `describe_tool_input`). Resolved by the generator in this
 * order: (1) `x-apideck-mcp.domain` overlay extension, (2) fallback
 * to `name.split('-')[0]`. Required and non-empty on every entry of the
 * generated `src/tools.ts`.
 */
export interface ToolDefinition {
    name: string;
    title?: string;
    description?: string;
    domain: string;
    scope: MCPScope;
    /**
     * Unified API + Unify `ResourceId`, equal to the path's second segment;
     * absent for platform tools and workflows.
     */
    resource?: {
        api: string;
        id: string;
    };
    /**
     * Names of the endpoint tools this tool calls internally (workflows only).
     * Under domain or resource scope grants, the tool is granted only when each
     * of these tools is granted too (see `isToolGranted`).
     */
    calls?: ReadonlyArray<string>;
    inputSchema: ZodObject<ZodRawShape>;
    /**
     * Optional per-tool annotation overrides merged over the scope defaults
     * (see `scopeAnnotations` in mtqs.ts). Use for closed-domain tools that
     * read a local registry rather than an external API (`openWorldHint:
     * false`), or any tool whose risk posture differs from its scope default.
     */
    annotations?: ToolAnnotations;
    handler: (args: Record<string, unknown>, extra: RequestHandlerExtra<ServerRequest, ServerNotification>) => CallToolResult | Promise<CallToolResult>;
}
export interface Logger {
    info(msg: string, meta?: Record<string, unknown>): void;
    warn(msg: string, meta?: Record<string, unknown>): void;
    error(msg: string, meta?: Record<string, unknown>): void;
}
export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'TRACE';
export type SecurityResolver = () => Promise<{
    apiKey: string;
}>;
export interface CallContext {
    apiKey: SecurityResolver;
    /**
     * Apideck consumer to scope calls to. Optional: the server can boot without
     * one (unscoped) and a per-call `consumer_id` argument can supply or override
     * it. When absent/empty, `x-apideck-consumer-id` is omitted from the outbound
     * request so application-scoped endpoints (e.g. `/webhook/logs`) work.
     */
    consumerId?: string;
    appId: string;
    serviceId?: string;
    /**
     * How Unify should read the bearer credential. `JWT` means `apiKey` holds a
     * Vault session token, sent with `x-apideck-auth-type: JWT` as the API
     * Explorer does. Absent: a regular API key. HTTP transport only (set from
     * the `x-apideck-auth-type` header); the stdio entry point always uses an
     * API key.
     */
    authType?: 'JWT';
    /**
     * When true, identity comes only from the boot header/query/env: a per-call
     * `consumer_id`/`service_id` tool argument that differs from it is refused
     * with a tool error (no API call). On by default for Vault session tokens
     * over HTTP. Absent/false keeps the default precedence (per-call argument
     * overrides boot identity).
     */
    lockIdentity?: boolean;
    signal?: AbortSignal;
    logger: Logger;
    /** Runtime mode, set by the server or context factory when known. */
    mode?: MCPMode;
    /**
     * Outbound query parameter key names (no values) from the last request.
     * Written by callRuntime after each outbound request; consumed by analytics
     * to populate query_param_keys on mcp_tool_called.
     */
    outboundQueryKeys?: string[];
    /**
     * Correlation ID tracing one MCP call across runtime logs, the outbound
     * Unify request (`x-correlation-id` header), and the PostHog event.
     * Read from the inbound `x-correlation-id` header or generated at the
     * entry point; always populated by the context factories.
     */
    correlationId?: string;
}
export type BinaryInput = string | {
    data: string | Uint8Array;
    mimeType: string;
};
export type QueryValue = unknown;
export interface RuntimeRequest {
    method: HttpMethod;
    path: string;
    query?: Record<string, QueryValue>;
    headers?: Record<string, string>;
    body?: unknown;
    context: CallContext;
}
export interface GeneratorOptions {
    specUrl: string;
    overlayPath: string;
    outputPath: string;
}
export interface RuntimeErrorOptions {
    status?: number;
    code?: string;
    body?: unknown;
    cause?: unknown;
}
export declare class RuntimeError extends Error {
    readonly status?: number;
    readonly code?: string;
    readonly body?: unknown;
    constructor(message: string, options?: RuntimeErrorOptions);
}
export type { CallToolResult, ServerRequest, ServerNotification, } from '@modelcontextprotocol/sdk/types.js';
export type { RequestHandlerExtra } from '@modelcontextprotocol/sdk/shared/protocol.js';
//# sourceMappingURL=types.d.ts.map