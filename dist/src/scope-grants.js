// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { SCOPES } from './types.js';
const NAME = /^[a-z0-9][a-z0-9_-]*$/;
/** The domain a grant names for a tool: the unified API, else the tool domain. */
const grantDomain = (tool) => tool.resource?.api ?? tool.domain;
export const buildScopeCatalog = (tools) => {
    const catalog = new Map();
    for (const tool of tools) {
        const domain = grantDomain(tool);
        let resources = catalog.get(domain);
        if (resources === undefined) {
            resources = new Set();
            catalog.set(domain, resources);
        }
        if (tool.resource !== undefined)
            resources.add(tool.resource.id);
    }
    return catalog;
};
/**
 * Parse scope tokens. Returns the invalid tokens when any token is invalid.
 * A token is invalid when its scope is unknown, its target is malformed, or
 * its domain or resource is not in `catalog`.
 */
export const parseScopeGrants = (tokens, catalog) => {
    const grants = [];
    const invalid = [];
    for (const token of tokens) {
        const colon = token.lastIndexOf(':');
        const scope = colon === -1 ? token : token.slice(colon + 1);
        if (!SCOPES.includes(scope)) {
            invalid.push(token);
            continue;
        }
        if (colon === -1) {
            grants.push({ scope: scope });
            continue;
        }
        const target = token.slice(0, colon);
        const dot = target.indexOf('.');
        const domain = dot === -1 ? target : target.slice(0, dot);
        const resource = dot === -1 ? undefined : target.slice(dot + 1);
        if (!NAME.test(domain) || (resource !== undefined && !NAME.test(resource))) {
            invalid.push(token);
            continue;
        }
        const resources = catalog.get(domain);
        if (resources === undefined || (resource !== undefined && !resources.has(resource))) {
            invalid.push(token);
            continue;
        }
        grants.push({
            scope: scope,
            domain,
            ...(resource !== undefined ? { resource } : {}),
        });
    }
    return invalid.length > 0 ? { invalid } : { grants };
};
/** True when every grant is a bare scope (no domain or resource). */
export const isPlainScopes = (grants) => grants.every((g) => g.domain === undefined);
/** True when at least one grant matches the tool itself (ignores `calls`). */
const matchesGrant = (tool, grants) => grants.some((g) => {
    if (g.scope !== tool.scope)
        return false;
    if (g.domain === undefined)
        return true;
    if (g.domain !== grantDomain(tool))
        return false;
    if (g.resource === undefined)
        return true;
    return tool.resource?.id === g.resource;
});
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
export const isToolGranted = (tool, grants, resolve = () => undefined) => {
    if (!matchesGrant(tool, grants))
        return false;
    if (tool.calls === undefined)
        return true;
    return tool.calls.every((name) => {
        const inner = resolve(name);
        return inner !== undefined && matchesGrant(inner, grants);
    });
};
//# sourceMappingURL=scope-grants.js.map