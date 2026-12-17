import type { CallContext, ToolDefinition } from './types.js';
export declare const DEFAULT_BASE_URL = "https://unify.apideck.com";
/** Unified API id -> set of resource ids the connector implements. */
export type SupportedResources = ReadonlyMap<string, ReadonlySet<string>>;
export interface UnsupportedResource {
    connector: string | undefined;
    unifiedApi: string | undefined;
    resource: string | undefined;
    action: string | undefined;
}
export declare const CAPABILITY_TTL_MS = 600000;
export declare const CAPABILITY_FAILURE_TTL_MS = 30000;
export declare const CAPABILITY_LOOKUP_TIMEOUT_MS = 5000;
export declare const CAPABILITY_CACHE_MAX_ENTRIES = 1000;
/**
 * Classify a downstream response as "the connector does not implement this
 * resource" (as opposed to an empty result or a record-level 404).
 */
export declare const detectUnsupportedResource: (status: number, body: unknown) => UnsupportedResource | null;
export declare const clearCapabilityCache: () => void;
export interface FetchSupportedResourcesOptions {
    context: CallContext;
    serviceId: string;
    now?: () => number;
}
/**
 * Look up which unified resources a connector implements. Fail-open: any
 * failure (including the lookup timeout) yields `null`, cached for the
 * shorter failure TTL.
 */
export declare const fetchSupportedResources: ({ context, serviceId, now, }: FetchSupportedResourcesOptions) => Promise<SupportedResources | null>;
/** Fail-open: unknown mapping, null caps, or undeclared API all keep the tool. */
export declare const isResourceSupported: (tool: Pick<ToolDefinition, "resource">, caps: SupportedResources | null) => boolean;
export declare const CONNECTIONS_TTL_MS = 60000;
export declare const clearConnectionsCache: () => void;
export interface FetchConsumerCapabilitiesOptions {
    context: CallContext;
    consumerId: string;
    now?: () => number;
}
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
export declare const fetchConsumerCapabilities: ({ context, consumerId, now, }: FetchConsumerCapabilitiesOptions) => Promise<SupportedResources | null>;
//# sourceMappingURL=capabilities.d.ts.map