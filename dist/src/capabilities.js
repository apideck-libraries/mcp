// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { createHash } from 'node:crypto';
// Lives here (not runtime.ts) so runtime -> capabilities stays one-way.
export const DEFAULT_BASE_URL = 'https://unify.apideck.com';
export const CAPABILITY_TTL_MS = 600_000;
// Failed lookups retry sooner so one blip doesn't disable scoping for 10 min.
export const CAPABILITY_FAILURE_TTL_MS = 30_000;
export const CAPABILITY_LOOKUP_TIMEOUT_MS = 5_000;
export const CAPABILITY_CACHE_MAX_ENTRIES = 1_000;
// ponytail: this matches Unify's message text, so update the regex if Unify
// changes the wording.
const UNSUPPORTED_RESOURCE_MESSAGE = /^Spec or operation \S+ for \S+ not found$/;
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const asString = (value) => typeof value === 'string' ? value : undefined;
/**
 * Classify a downstream response as "the connector does not implement this
 * resource" (as opposed to an empty result or a record-level 404).
 */
export const detectUnsupportedResource = (status, body) => {
    if (status !== 404 || !isRecord(body))
        return null;
    if (body.type_name !== 'ConnectorExecutionError')
        return null;
    const detail = body.detail;
    if (!isRecord(detail) || !isRecord(detail.error))
        return null;
    const message = detail.error.message;
    if (typeof message !== 'string' || !UNSUPPORTED_RESOURCE_MESSAGE.test(message)) {
        return null;
    }
    const ctx = isRecord(detail.context) ? detail.context : {};
    return {
        connector: asString(ctx.connector),
        unifiedApi: asString(ctx.unified_api),
        resource: asString(ctx.resource),
        action: asString(ctx.action),
    };
};
// ponytail: FIFO-capped per-process map (callers control service_id, so it
// must be bounded); switch to LRU if hit rate suffers at the cap.
const capabilityCache = new Map();
export const clearCapabilityCache = () => {
    capabilityCache.clear();
};
const SUPPORTED_STATUSES = new Set(['live', 'beta']);
const parseSupportedResources = (payload) => {
    if (!isRecord(payload) || !isRecord(payload.data))
        return null;
    const apis = payload.data.unified_apis;
    if (!Array.isArray(apis))
        return null;
    const result = new Map();
    for (const api of apis) {
        if (!isRecord(api) || typeof api.id !== 'string')
            continue;
        const ids = new Set();
        const resources = Array.isArray(api.supported_resources)
            ? api.supported_resources
            : [];
        for (const res of resources) {
            if (isRecord(res) &&
                typeof res.id === 'string' &&
                typeof res.status === 'string' &&
                SUPPORTED_STATUSES.has(res.status)) {
                ids.add(res.id);
            }
        }
        result.set(api.id, ids);
    }
    return result;
};
/**
 * Look up which unified resources a connector implements. Fail-open: any
 * failure (including the lookup timeout) yields `null`, cached for the
 * shorter failure TTL.
 */
export const fetchSupportedResources = async ({ context, serviceId, now = Date.now, }) => {
    const key = `${context.appId}:${serviceId}`;
    const cached = capabilityCache.get(key);
    if (cached !== undefined && cached.expiresAt > now())
        return cached.value;
    let value = null;
    try {
        const { apiKey } = await context.apiKey();
        const baseUrl = process.env.APIDECK_BASE_URL ?? DEFAULT_BASE_URL;
        const resp = await fetch(`${baseUrl}/connector/connectors/${encodeURIComponent(serviceId)}`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'x-apideck-app-id': context.appId,
                Accept: 'application/json',
                ...(context.authType === 'JWT' ? { 'x-apideck-auth-type': 'JWT' } : {}),
            },
            // list_tools awaits this, so bound it even when the caller has no signal.
            signal: context.signal !== undefined
                ? AbortSignal.any([
                    context.signal,
                    AbortSignal.timeout(CAPABILITY_LOOKUP_TIMEOUT_MS),
                ])
                : AbortSignal.timeout(CAPABILITY_LOOKUP_TIMEOUT_MS),
        });
        if (resp.status === 200) {
            value = parseSupportedResources(await resp.json());
        }
    }
    catch {
        value = null;
    }
    // A cancelled call says nothing about the connector; don't cache it.
    if (context.signal?.aborted === true)
        return value;
    capabilityCache.delete(key);
    if (capabilityCache.size >= CAPABILITY_CACHE_MAX_ENTRIES) {
        const oldest = capabilityCache.keys().next().value;
        if (oldest !== undefined)
            capabilityCache.delete(oldest);
    }
    const ttl = value === null ? CAPABILITY_FAILURE_TTL_MS : CAPABILITY_TTL_MS;
    capabilityCache.set(key, { expiresAt: now() + ttl, value });
    return value;
};
/** Fail-open: unknown mapping, null caps, or undeclared API all keep the tool. */
export const isResourceSupported = (tool, caps) => {
    if (tool.resource === undefined || caps === null)
        return true;
    const ids = caps.get(tool.resource.api);
    if (ids === undefined)
        return true;
    return ids.has(tool.resource.id);
};
export const CONNECTIONS_TTL_MS = 60_000;
// ponytail: same FIFO cap as capabilityCache (callers control consumer_id).
// Holds the running lookup too, so parallel callers share one request.
const connectionsCache = new Map();
export const clearConnectionsCache = () => {
    connectionsCache.clear();
};
/** Unified API id -> service ids of the consumer's enabled, callable connections. */
const parseCallableConnections = (payload) => {
    if (!isRecord(payload) || !Array.isArray(payload.data))
        return null;
    const result = new Map();
    for (const conn of payload.data) {
        if (!isRecord(conn) ||
            typeof conn.unified_api !== 'string' ||
            typeof conn.service_id !== 'string' ||
            conn.state !== 'callable' ||
            conn.enabled === false) {
            continue;
        }
        const ids = result.get(conn.unified_api) ?? [];
        if (!ids.includes(conn.service_id))
            ids.push(conn.service_id);
        result.set(conn.unified_api, ids);
    }
    return result;
};
const fetchCallableConnections = async (context, apiKey, consumerId) => {
    try {
        const baseUrl = process.env.APIDECK_BASE_URL ?? DEFAULT_BASE_URL;
        const resp = await fetch(`${baseUrl}/vault/connections`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${apiKey}`,
                'x-apideck-app-id': context.appId,
                'x-apideck-consumer-id': consumerId,
                Accept: 'application/json',
                ...(context.authType === 'JWT' ? { 'x-apideck-auth-type': 'JWT' } : {}),
            },
            // Shared by every caller with this key, so no single caller's signal
            // may cancel it; only the timeout bounds it.
            signal: AbortSignal.timeout(CAPABILITY_LOOKUP_TIMEOUT_MS),
        });
        if (resp.status !== 200)
            return null;
        return parseCallableConnections(await resp.json());
    }
    catch {
        return null;
    }
};
const lookupConsumerCapabilities = async (context, apiKey, consumerId, now) => {
    const connections = await fetchCallableConnections(context, apiKey, consumerId);
    if (connections === null)
        return null;
    const result = new Map();
    await Promise.all([...connections].map(async ([api, serviceIds]) => {
        if (serviceIds.length !== 1)
            return;
        const caps = await fetchSupportedResources({
            context,
            serviceId: serviceIds[0],
            now,
        });
        const ids = caps?.get(api);
        if (ids !== undefined)
            result.set(api, ids);
    }));
    return result.size > 0 ? result : null;
};
/**
 * Detect the connector without a service_id: read the consumer's callable
 * connections from Vault, and for each unified API with exactly one callable
 * connection, take that connector's supported resources for that API.
 * Unified APIs with zero or several connections are left out of the map, so
 * isResourceSupported keeps their tools (fail-open). Returns null when the
 * lookup fails or nothing could be detected.
 *
 * The result is cached per app, consumer and credential: the key holds a
 * SHA-256 of the API key or token (never the secret), so a caller with other
 * credentials cannot read a result fetched with valid ones. A running lookup
 * is in the cache too, so parallel callers share it.
 */
export const fetchConsumerCapabilities = async ({ context, consumerId, now = Date.now, }) => {
    let apiKey;
    try {
        ({ apiKey } = await context.apiKey());
    }
    catch {
        return null;
    }
    const credentialHash = createHash('sha256').update(apiKey).digest('hex');
    const key = `${context.appId}:${consumerId}:${context.authType ?? 'key'}:${credentialHash}`;
    const cached = connectionsCache.get(key);
    if (cached !== undefined && cached.expiresAt > now())
        return cached.promise;
    // The lookup outlives the call that starts it (it warms the cache), so it
    // does not take that call's signal.
    const { signal: _callSignal, ...sharedContext } = context;
    const entry = {
        expiresAt: Number.POSITIVE_INFINITY,
        promise: Promise.resolve(null),
    };
    entry.promise = lookupConsumerCapabilities(sharedContext, apiKey, consumerId, now).then((value) => {
        if (connectionsCache.get(key) === entry) {
            entry.expiresAt =
                now() + (value === null ? CAPABILITY_FAILURE_TTL_MS : CONNECTIONS_TTL_MS);
        }
        return value;
    }, () => {
        // A rejected lookup is not cached: the next call tries again.
        if (connectionsCache.get(key) === entry)
            connectionsCache.delete(key);
        return null;
    });
    connectionsCache.delete(key);
    if (connectionsCache.size >= CAPABILITY_CACHE_MAX_ENTRIES) {
        const oldest = connectionsCache.keys().next().value;
        if (oldest !== undefined)
            connectionsCache.delete(oldest);
    }
    connectionsCache.set(key, entry);
    return entry.promise;
};
//# sourceMappingURL=capabilities.js.map