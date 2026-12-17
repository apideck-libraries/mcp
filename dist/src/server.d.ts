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
import type { Analytics } from './analytics.js';
import { type ScopeGrant } from './scope-grants.js';
import type { CallContext, MCPMode, MCPScope } from './types.js';
export declare const createServer: (opts: {
    mode: MCPMode;
    allowedTools?: string[];
    scopes?: MCPScope[];
    /**
     * Scopes narrowed to a domain or resource (e.g. `accounting.invoices:read`).
     * A tool must match at least one grant. Applies on top of `scopes`.
     */
    scopeGrants?: ScopeGrant[];
    smoke?: boolean;
    analytics?: Analytics;
    getContext?: () => CallContext;
}) => McpServer;
//# sourceMappingURL=server.d.ts.map