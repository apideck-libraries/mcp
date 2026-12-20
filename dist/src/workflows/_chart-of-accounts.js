// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Apideck
/**
 * Shared logic for the chart-of-accounts workflows (`apideck-plan-account-mapping`,
 * `apideck-provision-ledger-accounts`).
 *
 * A platform that posts to its customers' ledgers needs one account per line it posts (a revenue category, a
 * tax, a payment method). The customer's chart of accounts may lack one, or hold only an inactive one. These
 * workflows find the candidates and create what is missing, with guardrails learned on real connectors:
 *
 * - The account type comes from the line's kind, by rule. Never `current_liability`: the QuickBooks connector
 *   creates an Accounts Payable account for it, and QuickBooks rejects that account on items and sales lines.
 *   Taxes held for someone else use `other_liability` (QuickBooks: Other Current Liability).
 * - A create sends `name` and `type` only (plus `description` when given). Leave out code, classification,
 *   fully_qualified_name, balances and sub_type, so the ledger applies its own defaults.
 * - QuickBooks posts every invoice line through an item, so revenue lines also need a service item linked to
 *   the line's income account.
 */
import { pickData, runStep } from './_helpers.js';
export const LINE_KINDS = [
    'revenue',
    'expense',
    'tax_liability',
    'liability',
    'asset',
    'bank',
    'receivable',
];
export const KIND_DESCRIPTION = 'What the line is: revenue (income), expense, tax_liability (tax collected for a government), liability (other money held for someone else, e.g. a suspense or deposit account), asset (clearing or other current asset), bank, receivable.';
/** The Apideck `type` for a new account of this kind. Never `current_liability`. */
export const accountTypeFor = (kind) => {
    switch (kind) {
        case 'revenue':
            return 'revenue';
        case 'expense':
            return 'expense';
        case 'tax_liability':
        case 'liability':
            return 'other_liability';
        case 'asset':
            return 'current_asset';
        case 'bank':
            return 'bank';
        case 'receivable':
            return 'accounts_receivable';
    }
};
export const isActive = (a) => a.active !== false && a.status !== 'inactive' && a.status !== 'archived';
const CLASSIFICATIONS = {
    revenue: ['revenue', 'income', 'other_income'],
    expense: ['expense', 'other_expense', 'costs_of_sales'],
    tax_liability: ['liability'],
    liability: ['liability'],
    asset: ['asset'],
    bank: ['asset'],
    receivable: ['asset'],
};
const TYPES = {
    revenue: ['revenue', 'sales', 'other_income'],
    expense: ['expense', 'other_expense', 'costs_of_sales'],
    tax_liability: ['other_liability', 'current_liability', 'non_current_liability'],
    liability: ['other_liability', 'current_liability', 'non_current_liability'],
    asset: ['current_asset', 'other_asset', 'bank', 'non_current_asset'],
    bank: ['bank'],
    receivable: ['accounts_receivable'],
};
/**
 * Whether an account can take this kind of line. Accounts Payable never takes a tax or other liability line:
 * QuickBooks rejects it on items and sales lines. When the connector returns neither classification nor type,
 * the account stays a candidate and the caller decides.
 */
export const isCompatible = (kind, a) => {
    if (a.header === true)
        return false;
    if (a.type === 'accounts_payable')
        return false;
    if (kind === 'bank' && a.type)
        return a.type === 'bank';
    if (kind === 'receivable' && a.type)
        return a.type === 'accounts_receivable';
    if (a.type)
        return TYPES[kind].includes(a.type);
    if (a.classification)
        return CLASSIFICATIONS[kind].includes(a.classification);
    return true;
};
const normalize = (s) => s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1);
/** Token overlap between a line and an account name, 0..1. 1 means the same words. */
export const nameScore = (line, account) => {
    const a = new Set(normalize(line));
    const b = new Set(normalize(account));
    if (!a.size || !b.size)
        return 0;
    let shared = 0;
    for (const t of a)
        if (b.has(t) || [...b].some((u) => u.length > 3 && t.length > 3 && (u.startsWith(t) || t.startsWith(u))))
            shared += 1;
    return shared / Math.max(a.size, b.size);
};
/** Share of the line's own words found in the account name, 0..1. 1 means every word of the line is there. */
export const lineCoverage = (line, account) => {
    const a = new Set(normalize(line));
    if (!a.size)
        return 0;
    return (nameScore(line, account) * Math.max(a.size, new Set(normalize(account)).size)) / a.size;
};
export const accountLabel = (a) => [a.code ?? a.nominal_code ?? a.display_id, a.name].filter(Boolean).join(' · ');
const MAX_PAGES = 10;
/** Every ledger account of the connection, up to 2,000 (10 pages of 200). */
export const listLedgerAccounts = async (tools, common, extra) => {
    const accounts = [];
    let service;
    let cursor;
    for (let page = 0; page < MAX_PAGES; page += 1) {
        const step = await runStep(tools, 'accounting-ledger-accounts-all', { ...common, limit: 200, ...(cursor ? { cursor } : {}) }, extra, (body) => {
            const b = (body ?? {});
            return { data: pickData(body), service: b.service, next: b.meta?.cursors?.next };
        });
        if (!step.ok)
            return { ok: false, step };
        if (Array.isArray(step.data.data))
            accounts.push(...step.data.data);
        if (typeof step.data.service === 'string')
            service = step.data.service;
        cursor = typeof step.data.next === 'string' && step.data.next ? step.data.next : undefined;
        if (!cursor)
            return { ok: true, accounts, service, truncated: false };
    }
    return { ok: true, accounts, service, truncated: true };
};
export const needsItems = (service) => service === 'quickbooks';
//# sourceMappingURL=_chart-of-accounts.js.map