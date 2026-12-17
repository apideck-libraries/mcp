import type { IncomingMessage, ServerResponse } from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createAnalytics } from '../src/analytics.js';
import { createServer } from '../src/server.js';
import type { MCPScope } from '../src/types.js';
export declare const config: {
    maxDuration: number;
};
/** Scopes for a Vault session token (JWT) request with no ?scopes= param. */
export declare const JWT_DEFAULT_SCOPES: ReadonlyArray<MCPScope>;
/** The domains and resources that `?scopes=` / `--scope` tokens may name. */
export declare const SCOPE_CATALOG: import("../src/scope-grants.js").ScopeCatalog;
export interface CreateHandlerOpts {
    transportFactory?: () => StreamableHTTPServerTransport;
    serverFactory?: typeof createServer;
    analyticsFactory?: typeof createAnalytics;
}
export declare const createHandler: (opts?: CreateHandlerOpts) => (req: IncomingMessage, res: ServerResponse) => Promise<void>;
declare const _default: (req: IncomingMessage, res: ServerResponse) => Promise<void>;
export default _default;
//# sourceMappingURL=mcp.d.ts.map