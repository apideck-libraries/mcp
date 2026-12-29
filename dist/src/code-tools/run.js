// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
/**
 * `apideck_run` code-tool. Runs a user-supplied JS script inside a
 * `node:vm` sandbox with `apideck.<methodName>` bound to endpoint
 * dispatches. Single-chokepoint preserved — bound methods invoke
 * `tool.handler` (which itself goes through `runtime.ts`).
 *
 * Sandbox isolation: `process`, `require`, `fs`, `child_process`,
 * `module`, `Buffer`, `global`, `__dirname`, `__filename` are NOT
 * injected. Tests assert `typeof process === 'undefined'`.
 */
import vm from 'node:vm';
import { z } from 'zod';
import { wrapHandlerWithAnalytics } from '../analytics.js';
import { kebabToCamel } from '../search-filter.js';
import { RuntimeError } from '../types.js';
const inputSchema = z.object({
    script: z
        .string()
        .describe('JavaScript source run in a sandboxed node:vm. Call endpoints via the injected `apideck.<methodName>(input)` proxy (method names from apideck_search) and return a value or assign to a top-level variable. No require/fs/process/network access beyond the proxy.'),
    timeout_ms: z
        .number()
        .optional()
        .describe('Hard wall-clock limit for script execution, in milliseconds. Defaults to 5000. Raise for scripts that fan out across many endpoint calls.'),
});
const DEFAULT_TIMEOUT_MS = 5000;
const stringifyArg = (arg) => {
    if (arg === null)
        return 'null';
    if (arg === undefined)
        return 'undefined';
    if (typeof arg === 'object') {
        try {
            return JSON.stringify(arg);
        }
        catch {
            return String(arg);
        }
    }
    return String(arg);
};
/**
 * Build a readable message for an upstream HTTP failure: `HTTP <status>`,
 * plus `: <message> - <detail>` from the Apideck error body when present.
 */
export const formatHttpErrorMessage = (status, body) => {
    const fields = body !== null && typeof body === 'object'
        ? body
        : {};
    const parts = [fields.message, fields.detail].filter((part) => typeof part === 'string' && part !== '');
    return parts.length > 0
        ? `HTTP ${status}: ${parts.join(' - ')}`
        : `HTTP ${status}`;
};
const buildApideckProxy = (endpointTools, extra, opts = {}) => {
    const { analytics, mode = 'code' } = opts;
    const proxy = {};
    for (const t of endpointTools) {
        const key = kebabToCamel(t.name);
        const dispatchTool = analytics
            ? wrapHandlerWithAnalytics(t, analytics, mode)
            : t;
        proxy[key] = async (input) => {
            let result;
            try {
                result = await dispatchTool.handler(input ?? {}, extra);
            }
            catch (err) {
                // Keep the upstream status + Apideck error body so scripts and the
                // `apideck_run` result can see them (#236).
                if (err instanceof RuntimeError && err.status !== undefined) {
                    throw Object.assign(new Error(formatHttpErrorMessage(err.status, err.body)), { status: err.status, body: err.body });
                }
                throw err;
            }
            const first = result.content[0];
            const text = first !== undefined && first.type === 'text' ? first.text : '';
            if (result.isError === true) {
                throw new Error(text);
            }
            try {
                const parsed = JSON.parse(text);
                return parsed.body?.data;
            }
            catch {
                return text;
            }
        };
    }
    return proxy;
};
/**
 * Build the `apideck_run` tool definition. Factory takes the endpoint
 * tool array (typically `tools` from `tools.ts`) so each call binds
 * `apideck.*` methods against a known set.
 *
 * When `opts.analytics` is provided, every `apideck.<method>(input)` call
 * inside the sandbox emits an `mcp_tool_called` event for the real
 * dispatched tool — `apideck_run` itself stays unwrapped so a single
 * client invocation that calls multiple endpoints emits one event per
 * endpoint dispatch.
 */
export const createRunTool = (endpointTools, opts = {}) => ({
    name: 'apideck_run',
    title: 'Apideck Run',
    description: 'Execute a JavaScript script in a sandbox. The `apideck` global exposes endpoint methods (e.g. apideck.accountingInvoicesList(input)). Returns { result, logs } on success, or isError with { error, logs } on failure; endpoint HTTP errors also include status and body (the Apideck error body). Inside scripts, catch (e) exposes e.message, e.status and e.body.',
    domain: 'code-tools',
    scope: 'destructive',
    inputSchema,
    handler: async (args, extra) => {
        const script = typeof args.script === 'string' ? args.script : '';
        const timeout = typeof args.timeout_ms === 'number' && args.timeout_ms > 0
            ? args.timeout_ms
            : DEFAULT_TIMEOUT_MS;
        const logs = [];
        const captureConsole = {
            log: (...a) => logs.push(a.map(stringifyArg).join(' ')),
            info: (...a) => logs.push(a.map(stringifyArg).join(' ')),
            warn: (...a) => logs.push(a.map(stringifyArg).join(' ')),
            error: (...a) => logs.push(a.map(stringifyArg).join(' ')),
        };
        const apideck = buildApideckProxy(endpointTools, extra, {
            ...(opts.analytics ? { analytics: opts.analytics } : {}),
            ...(opts.mode ? { mode: opts.mode } : {}),
        });
        // The sandbox object is the vm global. Give it a null prototype so the
        // global does not inherit from the host realm's `Object.prototype`:
        // otherwise `globalThis.constructor` is the host `Object` and
        // `globalThis.constructor.constructor` is the host `Function`, a bridge
        // into the host realm. `Object.create(null)` closes that originally
        // reported path on its own (no `setPrototypeOf(globalThis, null)` is
        // needed, and that call would break scripts that use inherited global
        // members such as `toString`/`hasOwnProperty`).
        const sandbox = Object.create(null);
        sandbox.apideck = apideck;
        sandbox.console = captureConsole;
        const ctx = vm.createContext(sandbox);
        // IMPORTANT: node:vm is NOT a security boundary (see the Node docs). This
        // bootstrap raises the bar but cannot seal the realm — a script can still
        // reach the host realm through, e.g., the host-realm error of a rejected
        // dynamic `import()`, which no node:vm option keeps in the vm realm. The
        // trust boundary is the deployment: the HTTP endpoint refuses code mode
        // unless an operator opts in (api/mcp.ts, httpCodeModeEnabled); local
        // stdio runs the operator's own scripts with the process's privileges.
        //
        // What the bootstrap does do:
        // - Re-wrap each host-realm callable on `apideck`/`console` into a vm-realm
        //   function, so `apideck.foo.constructor` / `console.log.constructor`
        //   resolve to the vm-realm Function, not the host's.
        // - Marshal every value that crosses host→vm back into the vm realm
        //   (#174 Finding 1): a resolved endpoint value is re-realmed via captured
        //   JSON, and a failure is re-thrown as a vm-realm Error carrying only the
        //   message string, a primitive `.status` and a JSON clone of `.body`
        //   (#236). No host-realm reference is handed to the script.
        // - Catch any throw from a host `console` member (e.g. a cyclic argument
        //   that makes the host stringifier fail) and re-throw a vm-realm Error, so
        //   the host error object never reaches the script.
        // Members are captured here, in the realm, before the user script runs, so
        // reassigning a global (e.g. `JSON.stringify = ...`) cannot intercept a
        // host value mid-marshal. `node:vm` still cannot defend against the
        // `Promise`/`Symbol.species` and dynamic-import paths; the endpoint gate
        // does.
        const bootstrap = `
      (() => {
        const RealmError = Error;
        const RealmString = String;
        const reflectApply = Reflect.apply;
        const objectKeys = Object.keys;
        const jsonParse = JSON.parse;
        const jsonStringify = JSON.stringify;
        const promiseResolve = Promise.resolve.bind(Promise);
        const promiseThen = Promise.prototype.then;
        const toVmError = (e) => {
          const err = new RealmError(
            e && e.message ? RealmString(e.message) : RealmString(e),
          );
          if (e && typeof e.status === 'number') err.status = e.status;
          if (e && e.body !== undefined) {
            // Unclonable body: drop it, keep message + status.
            try { err.body = jsonParse(jsonStringify(e.body)); } catch (_) {}
          }
          return err;
        };
        const wrapConsole = (originalRef) => {
          const wrapped = Object.create(null);
          for (const k of objectKeys(originalRef)) {
            const fn = originalRef[k];
            wrapped[k] = function(...args) {
              try { return reflectApply(fn, undefined, args); }
              catch (e) { throw toVmError(e); }
            };
          }
          return wrapped;
        };
        const wrapApideck = (originalRef) => {
          const wrapped = Object.create(null);
          for (const k of objectKeys(originalRef)) {
            const fn = originalRef[k];
            wrapped[k] = function(...args) {
              const p0 = promiseResolve();
              const p1 = reflectApply(promiseThen, p0, [
                () => reflectApply(fn, undefined, args),
              ]);
              return reflectApply(promiseThen, p1, [
                (v) => (v === undefined ? undefined : jsonParse(jsonStringify(v))),
                (e) => { throw toVmError(e); },
              ]);
            };
          }
          return wrapped;
        };
        globalThis.apideck = wrapApideck(globalThis.apideck);
        globalThis.console = wrapConsole(globalThis.console);
      })();
    `;
        vm.runInContext(bootstrap, ctx);
        const wrapped = `(async () => { ${script} })()`;
        let timer;
        try {
            const vmPromise = Promise.resolve(vm.runInContext(wrapped, ctx, { timeout }));
            const timeoutPromise = new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('apideck_run timeout')), timeout);
            });
            const result = await Promise.race([vmPromise, timeoutPromise]);
            return {
                content: [
                    { type: 'text', text: JSON.stringify({ result, logs }) },
                ],
            };
        }
        catch (err) {
            // Errors thrown inside the vm context have a different Error realm,
            // so `err instanceof Error` returns false. Duck-type on `.message`.
            const message = err !== null &&
                typeof err === 'object' &&
                'message' in err &&
                typeof err.message === 'string'
                ? err.message
                : String(err);
            const fields = err !== null && typeof err === 'object'
                ? err
                : {};
            const payload = {
                error: message,
                ...(typeof fields.status === 'number'
                    ? { status: fields.status, body: fields.body }
                    : {}),
                logs,
            };
            return {
                isError: true,
                content: [{ type: 'text', text: JSON.stringify(payload) }],
            };
        }
        finally {
            if (timer !== undefined)
                clearTimeout(timer);
        }
    },
});
//# sourceMappingURL=run.js.map