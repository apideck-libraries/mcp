// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { z } from 'zod';
import { KIND_DESCRIPTION, LINE_KINDS, accountLabel, accountTypeFor, isActive, listLedgerAccounts, needsItems, } from './_chart-of-accounts.js';
import { extractServiceContext, pickData, runStep, workflowJsonResult } from './_helpers.js';
const inputSchema = z.object({
    accounts: z
        .array(z.object({
        key: z.string().min(1).describe('Your own id for the line, echoed back (e.g. "cat:ev-charging").'),
        name: z.string().min(1).max(100).describe('The account name to create, in the language of the chart (e.g. "EV Charging Revenue").'),
        kind: z.enum(LINE_KINDS).describe(KIND_DESCRIPTION),
        description: z.string().max(400).optional().describe('Optional account description.'),
    }))
        .min(1)
        .max(50)
        .describe('The accounts to create. Plan them first with `apideck-plan-account-mapping`.'),
    create_items: z
        .boolean()
        .default(false)
        .describe('QuickBooks only: also create one service item per revenue account, linked to it as the income account. QuickBooks posts invoice lines through items. Ignored on other services.'),
    'x-apideck-service-id': z.string().optional().describe('Target accounting service when the consumer has multiple connections (e.g. "xero", "quickbooks").'),
});
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const createProvisionLedgerAccounts = (tools) => ({
    name: 'apideck-provision-ledger-accounts',
    title: 'Create missing ledger accounts',
    description: [
        "Create the ledger accounts your platform needs in the customer's chart of accounts, with the right account type for each, and optionally the QuickBooks items that post to them.",
        '',
        '**Mutating.** Creates accounts (and items) in the connected accounting system. Confirm the list with the user before invoking.',
        '',
        'Guardrails:',
        '- Reads the chart first. An active account with the same name is reused, not created again (`exists`).',
        '- An inactive account with the same name is not duplicated (`inactive_exists`): most ledgers keep the name reserved. Reactivate it in the ledger, or pick another name.',
        '- The type comes from `kind`, by rule: revenue → `revenue`, expense → `expense`, tax_liability and liability → `other_liability`, asset → `current_asset`, bank → `bank`, receivable → `accounts_receivable`. Never `current_liability`: the QuickBooks connector creates an Accounts Payable account for it, which QuickBooks rejects on items and sales lines.',
        '- Sends name and type only (plus description). Code, classification, sub type and balances are left to the ledger.',
        '- One failed account does not stop the others. Each line reports its own status.',
        '',
        'Use `apideck-plan-account-mapping` first to find what already exists.',
        '',
        "Requires an active `accounting` connection on the consumer. Consumer auth is resolved server-side — don't pass API keys in arguments.",
    ].join('\n'),
    domain: 'workflows',
    scope: 'write',
    calls: ['accounting-ledger-accounts-all', 'accounting-ledger-accounts-add', 'accounting-invoice-items-all', 'accounting-invoice-items-add'],
    inputSchema,
    handler: async (args, extra) => {
        const wanted = (args.accounts ?? []);
        const createItems = args.create_items === true;
        const { serviceId, common } = extractServiceContext(args);
        const listed = await listLedgerAccounts(tools, common, extra);
        if (!listed.ok) {
            return workflowJsonResult({
                error: listed.step.unsupported ? listed.step.reason : listed.step.error,
                failingStep: 'accounting-ledger-accounts-all',
                upstream: listed.step.upstream,
            }, true);
        }
        const service = serviceId ?? listed.service;
        const withItems = createItems && needsItems(service);
        const known = [...listed.accounts];
        const results = [];
        for (const w of wanted) {
            const type = accountTypeFor(w.kind);
            const base = { key: w.key, name: w.name, kind: w.kind, type };
            const matches = known.filter((a) => typeof a.name === 'string' && sameName(a.name, w.name));
            const active = matches.find(isActive);
            let result;
            if (active) {
                result = { ...base, status: 'exists', account_id: active.id ?? null, detail: `Reused ${accountLabel(active)}.` };
            }
            else if (matches[0]) {
                const inactive = matches[0];
                results.push({
                    ...base,
                    status: 'inactive_exists',
                    account_id: inactive.id ?? null,
                    detail: `${accountLabel(inactive)} exists but is inactive. Reactivate it in the ledger, or choose another name.`,
                });
                continue;
            }
            else {
                const step = await runStep(tools, 'accounting-ledger-accounts-add', { ...common, name: w.name, type, ...(w.description ? { description: w.description } : {}) }, extra, (body) => (pickData(body) ?? {}));
                if (!step.ok) {
                    results.push({ ...base, status: 'failed', account_id: null, detail: step.unsupported ? step.reason : step.error });
                    continue;
                }
                const id = typeof step.data.id === 'string' || typeof step.data.id === 'number' ? String(step.data.id) : null;
                known.push({ ...(id ? { id } : {}), name: w.name, type, active: true });
                result = { ...base, status: 'created', account_id: id };
            }
            if (withItems && w.kind === 'revenue' && result.account_id) {
                result.item = await ensureItem(tools, common, extra, w.name, result.account_id);
            }
            results.push(result);
        }
        const count = (s) => results.filter((r) => r.status === s).length;
        const notes = [];
        if (listed.truncated)
            notes.push('The chart has more than 2,000 accounts; names were checked against the first 2,000 only.');
        if (createItems && !needsItems(service))
            notes.push(`Items were not created: only QuickBooks needs them (service: ${service ?? 'unknown'}).`);
        const failed = count('failed');
        return workflowJsonResult({
            service_id: service ?? null,
            summary: { created: count('created'), exists: count('exists'), inactive_exists: count('inactive_exists'), failed },
            accounts: results,
            ...(notes.length ? { notes } : {}),
        }, failed > 0 && failed === results.length);
    },
});
/** Find a QuickBooks item by name, or create a service item that posts to the account. */
const ensureItem = async (tools, common, extra, name, accountId) => {
    const found = await runStep(tools, 'accounting-invoice-items-all', { ...common, filter: { name }, limit: 20 }, extra);
    if (found.ok && Array.isArray(found.data)) {
        const hit = found.data.find((i) => typeof i.name === 'string' && sameName(i.name, name));
        if (hit)
            return { status: 'exists', id: hit.id == null ? null : String(hit.id) };
    }
    const made = await runStep(tools, 'accounting-invoice-items-add', { ...common, name, type: 'service', sold: true, income_account: { id: accountId } }, extra, (body) => (pickData(body) ?? {}));
    if (!made.ok)
        return { status: 'failed', error: made.unsupported ? made.reason : made.error };
    return { status: 'created', id: made.data.id == null ? null : String(made.data.id) };
};
//# sourceMappingURL=provision-ledger-accounts.js.map