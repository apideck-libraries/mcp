// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
import { z } from 'zod';
import { KIND_DESCRIPTION, LINE_KINDS, accountLabel, accountTypeFor, isActive, isCompatible, lineCoverage, listLedgerAccounts, nameScore, needsItems, } from './_chart-of-accounts.js';
import { extractServiceContext, workflowJsonResult } from './_helpers.js';
const MAX_CANDIDATES = 5;
/** A score at or above this, on a compatible active account, is a confident match. */
const MATCH_SCORE = 0.75;
const inputSchema = z.object({
    lines: z
        .array(z.object({
        key: z.string().min(1).describe('Your own id for the line, echoed back (e.g. "cat:parking").'),
        name: z.string().min(1).describe('The line as the user knows it (e.g. "Parking", "City tax", "Card terminal").'),
        kind: z.enum(LINE_KINDS).describe(KIND_DESCRIPTION),
        description: z.string().optional().describe('Optional extra words that help find the account (e.g. "valet and garage").'),
    }))
        .min(1)
        .max(100)
        .describe('The lines your platform posts that each need a ledger account.'),
    'x-apideck-service-id': z.string().optional().describe('Target accounting service when the consumer has multiple connections (e.g. "xero", "quickbooks").'),
});
const candidate = (a, score) => ({
    id: a.id ?? null,
    label: accountLabel(a),
    type: a.type ?? null,
    classification: a.classification ?? null,
    score: Math.round(score * 100) / 100,
});
const planLine = (line, accounts) => {
    const words = [line.name, line.description].filter(Boolean).join(' ');
    const scored = accounts
        .filter((a) => typeof a.id === 'string' && typeof a.name === 'string')
        .map((a) => ({ a, score: nameScore(words, a.name) }));
    const candidates = scored
        .filter(({ a }) => isActive(a) && isCompatible(line.kind, a))
        .sort((x, y) => y.score - x.score)
        .slice(0, MAX_CANDIDATES);
    // Inactive accounts that look like the line: a mapping to one of them fails at posting time.
    const inactive = scored
        .filter(({ a, score }) => !isActive(a) && (score >= 0.5 || lineCoverage(words, a.name) >= 1))
        .map(({ a }) => accountLabel(a));
    const best = candidates[0];
    const suggestion = best && best.score >= MATCH_SCORE
        ? { action: 'map', account_id: best.a.id, reason: `Name matches ${accountLabel(best.a)}.` }
        : { action: 'decide', reason: candidates.length ? 'No confident name match: pick a candidate by meaning, or create the account.' : 'No compatible active account: create one.' };
    return {
        key: line.key,
        name: line.name,
        kind: line.kind,
        suggestion,
        candidates: candidates.filter(({ score }) => score > 0).map(({ a, score }) => candidate(a, score)),
        create_proposal: { name: line.name, type: accountTypeFor(line.kind) },
        ...(inactive.length ? { inactive_lookalikes: inactive } : {}),
    };
};
export const createPlanAccountMapping = (tools) => ({
    name: 'apideck-plan-account-mapping',
    title: 'Plan chart-of-accounts mapping',
    description: [
        "Plan how your platform's lines (revenue categories, taxes, payment methods, clearing accounts) map to the customer's own chart of accounts.",
        '',
        'Reads every ledger account once, then returns per line: up to 5 compatible active candidates ranked by name, a suggestion (`map` when one name matches well, else `decide`), inactive look-alikes to avoid, and a `create_proposal` with the account type to use if nothing fits.',
        '',
        'Read-only. You decide each line by meaning: prefer a specific account over a catch-all, never map to an inactive account, and treat taxes collected for a government as liabilities, not revenue. Then create the missing accounts with `apideck-provision-ledger-accounts`, after the user agrees.',
        '',
        'Compatibility is by type and classification. Accounts Payable never counts as a candidate for a tax or other liability line: QuickBooks rejects it on items and sales lines.',
        '',
        "Requires an active `accounting` connection on the consumer. Consumer auth is resolved server-side — don't pass API keys in arguments.",
    ].join('\n'),
    domain: 'workflows',
    scope: 'read',
    calls: ['accounting-ledger-accounts-all'],
    inputSchema,
    handler: async (args, extra) => {
        const lines = (args.lines ?? []);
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
        const notes = [];
        if (listed.truncated)
            notes.push('The chart has more than 2,000 accounts; only the first 2,000 were compared.');
        if (needsItems(service)) {
            notes.push('QuickBooks posts invoice lines through items: pass `create_items: true` to `apideck-provision-ledger-accounts` for revenue lines.');
        }
        return workflowJsonResult({
            service_id: service ?? null,
            accounts_read: listed.accounts.length,
            lines: lines.map((l) => planLine(l, listed.accounts)),
            ...(notes.length ? { notes } : {}),
        });
    },
});
//# sourceMappingURL=plan-account-mapping.js.map