// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { randomUUID } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { waitUntil } from '@vercel/functions';
import { createAnalytics } from '../src/analytics.js';
import { createConsoleLogger } from '../src/logger.js';
import { buildScopeCatalog, isPlainScopes, parseScopeGrants, } from '../src/scope-grants.js';
import { createServer } from '../src/server.js';
import { tools as allTools } from '../src/tools.js';
import { SCOPES } from '../src/types.js';
import { PKG_VERSION } from '../src/version.js';
import { workflows } from '../src/workflows/index.js';
export const config = { maxDuration: 60 };
/** Scopes for a Vault session token (JWT) request with no ?scopes= param. */
export const JWT_DEFAULT_SCOPES = ['read', 'write'];
/** The domains and resources that `?scopes=` / `--scope` tokens may name. */
export const SCOPE_CATALOG = buildScopeCatalog([...allTools, ...workflows]);
/**
 * Whether `code` mode is served over this HTTP endpoint.
 *
 * `code` mode runs caller-supplied JavaScript in a `node:vm` context. Node
 * documents that `node:vm` is not a security mechanism: a script can reach the
 * host realm — e.g. through the host-realm error of a rejected dynamic
 * `import()` — and read `process.env` without calling any `apideck.*` method.
 * This endpoint is an unauthenticated, multi-tenant surface, so code mode is
 * refused here unless an operator opts in explicitly. Local stdio
 * (`mcp start --mode code`) is unaffected: there the operator runs their own
 * scripts with the process's own privileges.
 */
const httpCodeModeEnabled = () => process.env.APIDECK_MCP_ENABLE_HTTP_CODE_MODE === 'true';
const CORS_HEADERS = [
    ['Access-Control-Allow-Origin', '*'],
    ['Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS'],
    // `*` never matches Authorization in a preflight, so list it explicitly.
    ['Access-Control-Allow-Headers', 'Content-Type, Authorization, *'],
];
const setCorsHeaders = (res) => {
    for (const [k, v] of CORS_HEADERS)
        res.setHeader(k, v);
};
const deriveDomainScopes = (ts) => [...new Set(ts.map((t) => t.domain))].sort();
const SERVER_DESCRIPTION = 'Apideck MCP server (clean-room): unified API tools across CRM, Accounting, HRIS, file storage, and more. ' +
    'With a Vault session token (x-apideck-auth-type: JWT) the defaults are scopes read,write (no delete tools) ' +
    'and a locked identity; pass ?scopes= or ?lock_identity=false to change them.';
const parseUrl = (rawUrl) => new URL(rawUrl ?? '/', 'http://localhost');
const getHeader = (headers, name) => {
    const v = headers[name.toLowerCase()];
    if (Array.isArray(v))
        return v[0];
    return v;
};
const parseAuthApiKey = (headers) => {
    const headerKey = getHeader(headers, 'x-apideck-api-key');
    if (headerKey)
        return headerKey;
    const auth = getHeader(headers, 'authorization');
    if (auth && /^Bearer\s+/i.test(auth)) {
        return auth.replace(/^Bearer\s+/i, '');
    }
    return undefined;
};
const envOrThrow = (key) => {
    const v = process.env[key];
    if (v === undefined || v === '') {
        throw new Error(`${key} must be set to invoke Apideck tools`);
    }
    return v;
};
export const createHandler = (opts = {}) => async (req, res) => {
    setCorsHeaders(res);
    const method = req.method ?? 'GET';
    if (method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
    }
    const url = parseUrl(req.url);
    if (url.searchParams.get('engine') === 'legacy') {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
            error: 'engine knob removed; clean-room generator only',
        }));
        return;
    }
    if (method === 'GET') {
        // Stateless server: no standalone SSE stream. The SDK client treats any
        // 2xx here as a stream and re-opens it every second forever; 405 is the
        // spec-defined "not offered" signal that stops it (issue #204).
        if (getHeader(req.headers, 'accept')
            ?.toLowerCase()
            .includes('text/event-stream')) {
            createConsoleLogger().info('mcp.sse_get_rejected', {
                userAgent: getHeader(req.headers, 'user-agent'),
            });
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
        }
        const body = {
            name: 'apideck-mcp',
            description: SERVER_DESCRIPTION,
            tools: allTools.length + workflows.length,
            modes: httpCodeModeEnabled()
                ? ['static', 'dynamic', 'code']
                : ['static', 'dynamic'],
            scopes: deriveDomainScopes(allTools),
            version: PKG_VERSION,
            commit_sha: process.env.VERCEL_GIT_COMMIT_SHA ?? null,
            sample_tools: allTools.slice(0, 5).map((t) => t.name),
            // Defaults for a Vault session token request with no ?scopes= or
            // ?lock_identity= param, so a client can see them before it connects.
            jwt_defaults: { scopes: [...JWT_DEFAULT_SCOPES], lock_identity: true },
        };
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(body));
        return;
    }
    if (method !== 'POST') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Method not allowed' }));
        return;
    }
    const headerApiKey = parseAuthApiKey(req.headers);
    const headerConsumerId = getHeader(req.headers, 'x-apideck-consumer-id');
    const headerAppId = getHeader(req.headers, 'x-apideck-app-id');
    const headerServiceId = getHeader(req.headers, 'x-apideck-service-id');
    // Identity query params for clients that can send only one credential (a
    // bearer). Ids aren't secrets; the API key is never read from the query.
    // Precedence: header > query > env. Empty values count as absent.
    const queryParam = (name) => url.searchParams.get(name) || undefined;
    const queryAppId = queryParam('app_id');
    const queryConsumerId = queryParam('consumer_id');
    const queryServiceId = queryParam('service_id');
    // Opt-in Vault session auth: with `x-apideck-auth-type: JWT` the bearer
    // credential is a session token (see CallContext.authType). Any other
    // value keeps API-key auth, matching Unify. Only honoured with a
    // client-supplied bearer, so the env API key is never sent labelled as a
    // JWT.
    const jwtAuth = headerApiKey !== undefined &&
        headerApiKey !== '' &&
        getHeader(req.headers, 'x-apideck-auth-type')?.trim().toUpperCase() ===
            'JWT';
    // Trace one MCP call across logs, the outbound Unify request, and PostHog.
    const correlationId = getHeader(req.headers, 'x-correlation-id') ?? randomUUID();
    res.setHeader('x-correlation-id', correlationId);
    const modeParam = url.searchParams.get('mode');
    const VALID_MODES = ['static', 'dynamic', 'code'];
    if (modeParam !== null && !VALID_MODES.includes(modeParam)) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
            error: `invalid mode: ${modeParam}; expected one of ${VALID_MODES.join(', ')}`,
        }));
        return;
    }
    const mode = modeParam ?? 'dynamic';
    // Refuse code mode on the HTTP surface unless an operator opts in. See
    // httpCodeModeEnabled: node:vm is not a trust boundary, so caller-supplied
    // scripts are not served to an unauthenticated endpoint by default.
    if (mode === 'code' && !httpCodeModeEnabled()) {
        createConsoleLogger().info('mcp.code_mode_refused', { correlationId });
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
            error: 'code mode is disabled on this endpoint. Use mode=dynamic, or run the server locally over stdio with --mode code.',
        }));
        return;
    }
    const scopesParam = url.searchParams.get('scopes');
    let scopes;
    let scopeGrants;
    if (scopesParam !== null) {
        const scopeTokens = scopesParam
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.length > 0);
        const parsed = parseScopeGrants(scopeTokens, SCOPE_CATALOG);
        if (scopeTokens.length === 0 || 'invalid' in parsed) {
            const unknown = 'invalid' in parsed ? ` (invalid: ${parsed.invalid.join(', ')})` : '';
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
                error: `invalid scopes: ${scopesParam}${unknown}; expected comma-separated values from ${SCOPES.join(', ')}, optionally narrowed as <domain>:<scope> or <domain>.<resource>:<scope> with an existing domain and resource (e.g. accounting.invoices:read)`,
            }));
            return;
        }
        if (isPlainScopes(parsed.grants)) {
            scopes = parsed.grants.map((g) => g.scope);
        }
        else {
            scopeGrants = parsed.grants;
        }
    }
    else if (jwtAuth) {
        // Safe default for Vault session tokens: an end user's agent can read
        // and write but not delete. Pass ?scopes=read,write,destructive to
        // allow deletes.
        scopes = [...JWT_DEFAULT_SCOPES];
    }
    // Consumer is optional: boot unscoped and let a per-call `consumer_id` arg
    // (or the header/query) supply it. App ID stays required. A Vault session
    // token carries its own consumer, so the server's APIDECK_CONSUMER_ID
    // default never applies to it: only a consumer the client names itself.
    const consumerId = headerConsumerId ??
        queryConsumerId ??
        (jwtAuth ? undefined : process.env.APIDECK_CONSUMER_ID);
    // When true, a per-call consumer_id/service_id tool argument that differs
    // from the boot header/query/env identity is refused (see
    // CallContext.lockIdentity).
    const lockIdentityParam = url.searchParams.get('lock_identity');
    if (lockIdentityParam !== null &&
        lockIdentityParam !== 'true' &&
        lockIdentityParam !== 'false') {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
            error: `invalid lock_identity: ${lockIdentityParam}; expected true or false`,
        }));
        return;
    }
    // Safe default for Vault session tokens: the session is pinned to its
    // boot identity unless the caller passes ?lock_identity=false.
    const lockIdentity = lockIdentityParam === 'true' || (lockIdentityParam === null && jwtAuth);
    const getContext = () => ({
        apiKey: async () => {
            const key = headerApiKey ?? process.env.APIDECK_API_KEY;
            if (!key || key === '') {
                throw new Error('APIDECK_API_KEY must be set to invoke Apideck tools');
            }
            return { apiKey: key };
        },
        ...(consumerId !== undefined && consumerId !== '' ? { consumerId } : {}),
        appId: headerAppId ?? queryAppId ?? envOrThrow('APIDECK_APP_ID'),
        ...(headerServiceId !== undefined && headerServiceId !== ''
            ? { serviceId: headerServiceId }
            : queryServiceId
                ? { serviceId: queryServiceId }
                : process.env.APIDECK_SERVICE_ID
                    ? { serviceId: process.env.APIDECK_SERVICE_ID }
                    : {}),
        logger: createConsoleLogger(),
        mode,
        correlationId,
        lockIdentity,
        ...(jwtAuth ? { authType: 'JWT' } : {}),
    });
    // Entry log so every request is traceable in Vercel logs by correlationId,
    // even when no tool runs.
    createConsoleLogger().info('mcp.request', { correlationId, method, mode });
    const posthogApiKey = process.env.POSTHOG_API_KEY;
    const analytics = (opts.analyticsFactory ?? createAnalytics)({
        ...(posthogApiKey ? { apiKey: posthogApiKey } : {}),
        logger: createConsoleLogger(),
        onBackground: (p) => waitUntil(p),
    });
    const server = (opts.serverFactory ?? createServer)({
        mode,
        getContext,
        analytics,
        ...(scopes !== undefined ? { scopes } : {}),
        ...(scopeGrants !== undefined ? { scopeGrants } : {}),
    });
    const transport = (opts.transportFactory ?? (() => new StreamableHTTPServerTransport({})))();
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
};
export default createHandler({});
//# sourceMappingURL=mcp.js.map