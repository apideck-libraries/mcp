import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { MCPScope, ToolDefinition } from './types.js';
import { type GrantTarget, type ScopeGrant } from './scope-grants.js';
export declare const registerTool: (server: McpServer, tool: ToolDefinition, opts: {
    allowedTools?: string[];
    scopes?: MCPScope[];
    scopeGrants?: ScopeGrant[];
    /** Looks up the tools a workflow calls; see `isToolGranted`. */
    resolveTool?: (name: string) => GrantTarget | undefined;
}) => number;
//# sourceMappingURL=registrar.d.ts.map