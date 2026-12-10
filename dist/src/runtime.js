// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { Buffer } from 'node:buffer';
import { API_VERSION } from './api-version.js';
import { DEFAULT_BASE_URL, detectUnsupportedResource } from './capabilities.js';
import { RuntimeError } from './types.js';
import { buildConnectionElicitation, connectionIssueFallback, detectConnectionIssue, mintVaultSessionUrl, } from './elicitation.js';
import { PKG_VERSION } from './version.js';
export { DEFAULT_BASE_URL } from './capabilities.js';
const MAX_ATTEMPTS = 4;
const BASE_DELAY_MS = 500;
const CAP_MS = 30_000;
const RETRIABLE_NETWORK_CODES = new Set([
    'ECONNRESET',
    'ECONNREFUSED',
    'EAI_AGAIN',
    'UND_ERR_SOCKET',
    'ETIMEDOUT',
    'ENETUNREACH',
]);
const RETRIABLE_STATUSES = new Set([408, 500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set([
    'GET',
    'HEAD',
    'PUT',
    'DELETE',
    'OPTIONS',
    'TRACE',
]);
const DATA_URL_PATTERN = /^data:([^;,]+);base64,(.+)$/;
const isBinaryStruct = (value) => {
    if (typeof value !== 'object' || value === null)
        return false;
    const v = value;
    if (typeof v.mimeType !== 'string')
        return false;
    return typeof v.data === 'string' || v.data instanceof Uint8Array;
};
const isDataUrl = (value) => typeof value === 'string' && DATA_URL_PATTERN.test(value);
const decodeBase64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const parseDataUrl = (s) => {
    const match = DATA_URL_PATTERN.exec(s);
    if (!match || !match[1] || !match[2]) {
        throw new RuntimeError('invalid data URL');
    }
    return { mimeType: match[1], bytes: decodeBase64(match[2]) };
};
const structToBytes = (data) => typeof data === 'string' ? decodeBase64(data) : data;
const classifyBody = (body) => {
    if (body === undefined || body === null)
        return { kind: 'none' };
    if (isDataUrl(body)) {
        const { mimeType, bytes } = parseDataUrl(body);
        return { kind: 'binary', bytes, mimeType };
    }
    if (isBinaryStruct(body)) {
        return {
            kind: 'binary',
            bytes: structToBytes(body.data),
            mimeType: body.mimeType,
        };
    }
    return { kind: 'json', data: body };
};
const isPlainObject = (v) => typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    Object.getPrototypeOf(v) === Object.prototype;
const appendQuery = (params, key, value) => {
    if (value === undefined || value === null)
        return;
    if (Array.isArray(value)) {
        for (const item of value)
            appendQuery(params, key, item);
        return;
    }
    if (isPlainObject(value)) {
        for (const [subKey, subVal] of Object.entries(value)) {
            appendQuery(params, `${key}[${subKey}]`, subVal);
        }
        return;
    }
    params.append(key, String(value));
};
const buildUrl = (req) => {
    const base = process.env.APIDECK_BASE_URL ?? DEFAULT_BASE_URL;
    const url = new URL(req.path, base);
    if (req.query) {
        for (const [k, v] of Object.entries(req.query)) {
            appendQuery(url.searchParams, k, v);
        }
    }
    return url;
};
// Network errors raised before the request reached the server: nothing was
// sent, so resending cannot create a second record. A reset or timeout can
// happen after the server accepted the request, so those are not in this set.
const PRE_SEND_NETWORK_CODES = new Set(['ECONNREFUSED', 'EAI_AGAIN', 'ENETUNREACH']);
const isIdempotent = (method) => IDEMPOTENT_METHODS.has(method);
const hasIdempotencyKey = (headers) => headers !== undefined &&
    Object.entries(headers).some(([name, value]) => name.toLowerCase() === 'idempotency-key' && value !== '');
/**
 * A request is safe to resend when its method is idempotent, or when it
 * carries an Idempotency-Key: the API then writes at most once per key. A POST
 * or PATCH without a key may already have created or changed a record when the
 * response was lost, so it is never resent after the server may have seen it.
 */
export const isSafeToResend = (method, headers) => isIdempotent(method) || hasIdempotencyKey(headers);
const isRetriableStatus = (status, method, headers) => RETRIABLE_STATUSES.has(status) && isSafeToResend(method, headers);
const isNetworkError = (err) => {
    if (!(err instanceof TypeError))
        return false;
    if (err.message !== 'fetch failed')
        return false;
    const cause = err.cause;
    if (typeof cause !== 'object' || cause === null)
        return false;
    const code = cause.code;
    return typeof code === 'string' && RETRIABLE_NETWORK_CODES.has(code);
};
export const computeDelay = (attempt, base, cap) => {
    const expCeil = Math.min(cap, base * 2 ** attempt);
    return expCeil * 0.8 + Math.random() * expCeil * 0.2;
};
const abortError = (signal) => {
    const reason = signal?.reason;
    if (reason instanceof Error)
        return reason;
    return new DOMException('Aborted', 'AbortError');
};
const sleep = (ms, signal) => new Promise((resolve, reject) => {
    if (signal?.aborted) {
        reject(abortError(signal));
        return;
    }
    let onAbort;
    const timer = setTimeout(() => {
        if (signal && onAbort)
            signal.removeEventListener('abort', onAbort);
        resolve();
    }, ms);
    if (signal) {
        onAbort = () => {
            clearTimeout(timer);
            reject(abortError(signal));
        };
        signal.addEventListener('abort', onAbort, { once: true });
    }
});
const extractMimeType = (contentType) => (contentType.split(';')[0] ?? '').trim().toLowerCase();
const tryParseBody = async (resp) => {
    const ct = resp.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
        try {
            return await resp.json();
        }
        catch {
            return null;
        }
    }
    const text = await resp.text();
    return text === '' ? null : text;
};
const mapSuccessResponse = async (resp, requestPath) => {
    const mime = extractMimeType(resp.headers.get('content-type') ?? '');
    if (mime.startsWith('image/')) {
        const bytes = new Uint8Array(await resp.arrayBuffer());
        return {
            kind: 'mcpContent',
            block: {
                type: 'image',
                data: Buffer.from(bytes).toString('base64'),
                mimeType: mime,
            },
        };
    }
    if (mime.startsWith('audio/')) {
        const bytes = new Uint8Array(await resp.arrayBuffer());
        return {
            kind: 'mcpContent',
            block: {
                type: 'audio',
                data: Buffer.from(bytes).toString('base64'),
                mimeType: mime,
            },
        };
    }
    if (mime === 'application/octet-stream' || mime === '') {
        const bytes = new Uint8Array(await resp.arrayBuffer());
        return {
            kind: 'mcpContent',
            block: {
                type: 'resource',
                resource: {
                    uri: `apideck://unify${requestPath}`,
                    blob: Buffer.from(bytes).toString('base64'),
                    mimeType: mime || 'application/octet-stream',
                },
            },
        };
    }
    const body = await tryParseBody(resp);
    return { kind: 'json', status: resp.status, body };
};
const prepareRequest = async (req) => {
    const { apiKey } = await req.context.apiKey();
    const headers = {};
    const shape = classifyBody(req.body);
    const canHaveBody = req.method !== 'GET' && req.method !== 'HEAD';
    let body;
    if (canHaveBody && shape.kind === 'json') {
        headers['content-type'] = 'application/json';
        body = JSON.stringify(shape.data);
    }
    else if (canHaveBody && shape.kind === 'binary') {
        const form = new FormData();
        const blob = new Blob([shape.bytes], { type: shape.mimeType });
        form.append('file', blob);
        body = form;
    }
    headers.authorization = `Bearer ${apiKey}`;
    // A Vault session token authenticates as the session's consumer; Unify
    // needs the auth type to read the bearer as a JWT rather than an API key.
    if (req.context.authType === 'JWT') {
        headers['x-apideck-auth-type'] = 'JWT';
    }
    // Omit the consumer header when unset so application-scoped endpoints
    // (e.g. /webhook/logs) run unscoped. Consumer-scoped endpoints return their
    // own "consumer required" error, which is surfaced to the caller.
    if (req.context.consumerId !== undefined && req.context.consumerId !== '') {
        headers['x-apideck-consumer-id'] = req.context.consumerId;
    }
    headers['x-apideck-app-id'] = req.context.appId;
    if (req.context.serviceId !== undefined && req.context.serviceId !== '') {
        headers['x-apideck-service-id'] = req.context.serviceId;
    }
    headers['user-agent'] =
        `apideck-mcp/${PKG_VERSION} (api/${API_VERSION}; mode/${req.context.mode ?? 'unknown'})`;
    if (req.context.correlationId !== undefined &&
        req.context.correlationId !== '') {
        headers['x-correlation-id'] = req.context.correlationId;
    }
    // Per-request headers (e.g. workflow-supplied `x-apideck-service-id`) win
    // over context defaults so a tool can target a specific connection.
    if (req.headers) {
        for (const [k, v] of Object.entries(req.headers))
            headers[k] = v;
    }
    const init = { method: req.method, headers };
    if (body !== undefined)
        init.body = body;
    if (req.context.signal !== undefined)
        init.signal = req.context.signal;
    return { url: buildUrl(req), init };
};
export const callRuntime = async (req, options = {}) => {
    const maxAttempts = options.maxAttempts ?? MAX_ATTEMPTS;
    const baseDelay = options.baseDelayMs ?? BASE_DELAY_MS;
    const cap = options.capMs ?? CAP_MS;
    const { logger, signal, correlationId } = req.context;
    const corr = correlationId ? { correlationId } : {};
    if (signal?.aborted)
        throw abortError(signal);
    const { url, init } = await prepareRequest(req);
    const queryKeys = [...new Set(url.searchParams.keys())];
    // Sidecar for analytics: surfaced as query_param_keys on mcp_tool_called.
    req.context.outboundQueryKeys = queryKeys;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        if (signal?.aborted)
            throw abortError(signal);
        logger.info('runtime.fetch', {
            ...corr,
            method: req.method,
            path: req.path,
            attempt,
            ...(queryKeys.length > 0 ? { queryKeys } : {}),
        });
        let resp;
        try {
            resp = await fetch(url, init);
        }
        catch (err) {
            if (signal?.aborted)
                throw abortError(signal);
            if (isNetworkError(err)) {
                logger.warn('runtime.network-error', {
                    ...corr,
                    code: err.cause.code,
                    attempt,
                });
                const resendable = isSafeToResend(req.method, req.headers) ||
                    PRE_SEND_NETWORK_CODES.has(err.cause.code);
                if (resendable && attempt < maxAttempts - 1) {
                    await sleep(computeDelay(attempt, baseDelay, cap), signal);
                    continue;
                }
                // A write that may have reached the server is returned, not resent.
                logger.error(resendable ? 'runtime.network-exhausted' : 'runtime.network-write-not-resent', {
                    ...corr,
                    code: err.cause.code,
                });
                throw new RuntimeError('network error', {
                    code: err.cause.code,
                    cause: err,
                });
            }
            throw err;
        }
        if (resp.ok) {
            return await mapSuccessResponse(resp, req.path);
        }
        const retriable = isRetriableStatus(resp.status, req.method, req.headers);
        if (retriable && attempt < maxAttempts - 1) {
            logger.warn('runtime.retriable-status', {
                ...corr,
                status: resp.status,
                attempt,
            });
            await sleep(computeDelay(attempt, baseDelay, cap), signal);
            continue;
        }
        const body = await tryParseBody(resp);
        logger.error('runtime.http-error', { ...corr, status: resp.status });
        const issue = detectConnectionIssue(resp.status, body);
        if (issue) {
            let sessionUrl = null;
            // Vault sessions are consumer-scoped; only mint a re-auth URL when a
            // consumer is set. Minting needs an API key, so a caller authenticated
            // with a Vault session token (authType JWT) skips it too. Both fall back
            // to the plain issue message.
            const { consumerId } = req.context;
            if (consumerId !== undefined &&
                consumerId !== '' &&
                req.context.authType !== 'JWT') {
                try {
                    sessionUrl = await mintVaultSessionUrl({
                        apiKey: req.context.apiKey,
                        appId: req.context.appId,
                        consumerId,
                        ...(signal !== undefined ? { signal } : {}),
                    });
                }
                catch {
                    sessionUrl = null;
                }
            }
            if (sessionUrl !== null)
                throw buildConnectionElicitation(issue, sessionUrl);
            return connectionIssueFallback(issue);
        }
        const unsupported = detectUnsupportedResource(resp.status, body);
        if (unsupported) {
            logger.warn('runtime.unsupported-resource', { ...corr });
            const connector = unsupported.connector ?? 'unknown';
            const unifiedApi = unsupported.unifiedApi ?? 'unknown';
            const resource = unsupported.resource ?? 'unknown';
            const action = unsupported.action ?? 'unknown';
            throw new RuntimeError(`unsupported_resource: the ${connector} connector does not support ${unifiedApi} resource "${resource}" (${action}). This is not an empty result; the data cannot be read through this connection.`, { status: resp.status, body, code: 'unsupported_resource' });
        }
        throw new RuntimeError(`HTTP ${resp.status}`, {
            status: resp.status,
            body,
        });
    }
    throw new RuntimeError('runtime loop exhausted without resolution');
};
//# sourceMappingURL=runtime.js.map