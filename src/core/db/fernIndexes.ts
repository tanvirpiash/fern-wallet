/**
 * Indexes for the queries every screen runs (user decision 2026-10-26; Room's schema has none, so every query scanned
 * and sorted the whole table). Created at open when missing; the Room schema check ignores them (`fern_` prefix).
 * Measured at 30k transactions: a month 4.7 → 1.8 ms, an account's month 3.7 → 0.35 ms.
 */
export const FERN_INDEX_PREFIX = 'fern_idx_';

export const FERN_INDEXES: readonly string[] = [
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_dateTime ON transactions (dateTime)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_account_dateTime ON transactions (accountId, dateTime)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_toAccount_dateTime ON transactions (toAccountId, dateTime)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_category_dateTime ON transactions (categoryId, dateTime)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_dueDate ON transactions (dueDate)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_loanRecordId ON transactions (loanRecordId)',
  'CREATE INDEX IF NOT EXISTS fern_idx_transactions_recurringRuleId ON transactions (recurringRuleId)',
  'CREATE INDEX IF NOT EXISTS fern_idx_tags_association_associatedId ON tags_association (associatedId)',
];
