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
import { type StepOutcome } from './_helpers.js';
import type { RequestHandlerExtra, ServerNotification, ServerRequest, ToolDefinition } from '../types.js';
export declare const LINE_KINDS: readonly ["revenue", "expense", "tax_liability", "liability", "asset", "bank", "receivable"];
export type LineKind = (typeof LINE_KINDS)[number];
export declare const KIND_DESCRIPTION = "What the line is: revenue (income), expense, tax_liability (tax collected for a government), liability (other money held for someone else, e.g. a suspense or deposit account), asset (clearing or other current asset), bank, receivable.";
/** The Apideck `type` for a new account of this kind. Never `current_liability`. */
export declare const accountTypeFor: (kind: LineKind) => string;
export type LedgerAccount = {
    id?: string;
    code?: string | null;
    nominal_code?: string | null;
    display_id?: string | null;
    name?: string | null;
    classification?: string | null;
    type?: string | null;
    status?: string | null;
    active?: boolean | null;
    header?: boolean | null;
};
export declare const isActive: (a: LedgerAccount) => boolean;
/**
 * Whether an account can take this kind of line. Accounts Payable never takes a tax or other liability line:
 * QuickBooks rejects it on items and sales lines. When the connector returns neither classification nor type,
 * the account stays a candidate and the caller decides.
 */
export declare const isCompatible: (kind: LineKind, a: LedgerAccount) => boolean;
/** Token overlap between a line and an account name, 0..1. 1 means the same words. */
export declare const nameScore: (line: string, account: string) => number;
/** Share of the line's own words found in the account name, 0..1. 1 means every word of the line is there. */
export declare const lineCoverage: (line: string, account: string) => number;
export declare const accountLabel: (a: LedgerAccount) => string;
export type ListOutcome = {
    ok: true;
    accounts: LedgerAccount[];
    service: string | undefined;
    truncated: boolean;
} | {
    ok: false;
    step: StepOutcome<unknown> & {
        ok: false;
    };
};
/** Every ledger account of the connection, up to 2,000 (10 pages of 200). */
export declare const listLedgerAccounts: (tools: ReadonlyArray<ToolDefinition>, common: Record<string, unknown>, extra: RequestHandlerExtra<ServerRequest, ServerNotification>) => Promise<ListOutcome>;
export declare const needsItems: (service: string | undefined) => boolean;
//# sourceMappingURL=_chart-of-accounts.d.ts.map