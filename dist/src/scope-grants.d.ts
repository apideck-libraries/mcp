import type { MCPScope, ToolDefinition } from './types.js';
/**
 * One allowed scope, optionally narrowed to a domain and a resource.
 *
 * Token grammar (one token per grant, comma-separated in `?scopes=`):
 * - `read`                      every tool with scope read
 * - `accounting:read`           read tools in the accounting domain
 * - `accounting.invoices:read`  read tools for accounting resource "invoices"
 */
export interface ScopeGrant {
    scope: MCPScope;
    domain?: string;
    resource?: string;
}
export type GrantTarget = Pick<ToolDefinition, 'scope' | 'domain' | 'resource'> & {
    calls?: ReadonlyArray<string>;
};
/**
 * The domains and resources a grant can name: domain -> resource ids. A domain
 * whose tools have no resource metadata (vault, proxy, webhook, workflows) has
 * an empty set, so only a domain-level grant can name it.
 */
export type ScopeCatalog = ReadonlyMap<string, ReadonlySet<string>>;
export declare const buildScopeCatalog: (tools: ReadonlyArray<Pick<ToolDefinition, "domain" | "resource">>) => ScopeCatalog;
/**
 * Parse scope tokens. Returns the invalid tokens when any token is invalid.
 * A token is invalid when its scope is unknown, its target is malformed, or
 * its domain or resource is not in `catalog`.
 */
export declare const parseScopeGrants: (tokens: ReadonlyArray<string>, catalog: ScopeCatalog) => {
    grants: ScopeGrant[];
} | {
    invalid: string[];
};
/** True when every grant is a bare scope (no domain or resource). */
export declare const isPlainScopes: (grants: ReadonlyArray<ScopeGrant>) => boolean;
/**
 * A tool is allowed when at least one grant matches it. A resource grant
 * matches only tools that declare that resource; tools without resource
 * metadata (workflows, meta helpers) match only domain or bare grants.
 *
 * A tool that calls other tools (a workflow, see `ToolDefinition.calls`) is
 * allowed only when every tool it calls is allowed too, so a `workflows:write`
 * grant cannot reach endpoints outside the other grants. `resolve` looks up
 * an inner tool by name; an inner tool it cannot find denies the tool, so a
 * caller that passes no resolver gets no tool that declares `calls`.
 */
export declare const isToolGranted: (tool: GrantTarget, grants: ReadonlyArray<ScopeGrant>, resolve?: (name: string) => GrantTarget | undefined) => boolean;
//# sourceMappingURL=scope-grants.d.ts.map