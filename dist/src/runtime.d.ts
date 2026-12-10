import type { CallToolResult, HttpMethod, RuntimeRequest } from './types.js';
export type McpContentBlock = {
    type: 'image';
    data: string;
    mimeType: string;
} | {
    type: 'audio';
    data: string;
    mimeType: string;
} | {
    type: 'resource';
    resource: {
        uri: string;
        blob: string;
        mimeType: string;
    };
};
export type RuntimeResult = {
    kind: 'json';
    status: number;
    body: unknown;
} | {
    kind: 'mcpContent';
    block: McpContentBlock;
};
export interface CallRuntimeOptions {
    maxAttempts?: number;
    baseDelayMs?: number;
    capMs?: number;
}
export { DEFAULT_BASE_URL } from './capabilities.js';
/**
 * A request is safe to resend when its method is idempotent, or when it
 * carries an Idempotency-Key: the API then writes at most once per key. A POST
 * or PATCH without a key may already have created or changed a record when the
 * response was lost, so it is never resent after the server may have seen it.
 */
export declare const isSafeToResend: (method: HttpMethod, headers?: Record<string, string>) => boolean;
export declare const computeDelay: (attempt: number, base: number, cap: number) => number;
export type CallRuntimeResult = RuntimeResult | CallToolResult;
export declare const callRuntime: (req: RuntimeRequest, options?: CallRuntimeOptions) => Promise<CallRuntimeResult>;
//# sourceMappingURL=runtime.d.ts.map