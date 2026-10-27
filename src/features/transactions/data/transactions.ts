/**
 * The `transactions` table (Kotlin `TransactionDao` + `WriteTransactionDao`). `dateTime` (when it happened; null for
 * a planned payment), `dueDate` and `paidForDateTime` are `Instant` columns (epoch millis). `isSynced`/`isDeleted` are
 * obsolete cloud-sync columns (`isDeleted` still filters the reads). Every DAO query is here with its SQL verbatim.
 *
 * Fern keeps a skipped occurrence of a recurring planned payment as a deleted row (`isDeleted = 1`, `dateTime` null,
 * its `dueDate` and `recurringRuleId` kept) so regenerating the rule doesn't bring it back (`findSkippedByRecurringRuleId`).
 * Every read but those below leaves deleted rows out; the backup carries them (Kotlin's reads skip them too).
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db, type Params } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';
import { epochMilliToInstant, instantToEpochMilli } from '@fern/core/time/dbTime';

export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
  TRANSFER = 'TRANSFER',
}

export const TRANSACTIONS_TABLE = 'transactions';

export interface Transaction {
  readonly accountId: string;
  readonly type: TransactionType;
  readonly amount: number;
  readonly toAccountId: string | null;
  readonly toAmount: number | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly dateTime: Instant | null;
  readonly categoryId: string | null;
  readonly dueDate: Instant | null;
  readonly recurringRuleId: string | null;
  readonly paidForDateTime: Instant | null;
  readonly attachmentUrl: string | null;
  /** the loan this transaction belongs to */
  readonly loanId: string | null;
  /** the loan record this transaction belongs to */
  readonly loanRecordId: string | null;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface TransactionRow {
  readonly accountId: string;
  readonly type: string;
  readonly amount: number;
  readonly toAccountId: string | null;
  readonly toAmount: number | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly dateTime: number | null;
  readonly categoryId: string | null;
  readonly dueDate: number | null;
  readonly recurringRuleId: string | null;
  readonly paidForDateTime: number | null;
  readonly attachmentUrl: string | null;
  readonly loanId: string | null;
  readonly loanRecordId: string | null;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = [
  'accountId',
  'type',
  'amount',
  'toAccountId',
  'toAmount',
  'title',
  'description',
  'dateTime',
  'categoryId',
  'dueDate',
  'recurringRuleId',
  'paidForDateTime',
  'attachmentUrl',
  'loanId',
  'loanRecordId',
  'isSynced',
  'isDeleted',
  'id',
] as const;

const instantOrNull = (ms: number | null | undefined) => (ms == null ? null : epochMilliToInstant(ms));
const msOrNull = (value: Instant | null) => (value == null ? null : instantToEpochMilli(value));

export function toTransaction(row: TransactionRow): Transaction {
  return {
    accountId: row.accountId,
    type: row.type as TransactionType,
    amount: row.amount,
    toAccountId: row.toAccountId ?? null,
    toAmount: row.toAmount ?? null,
    title: row.title ?? null,
    description: row.description ?? null,
    dateTime: instantOrNull(row.dateTime),
    categoryId: row.categoryId ?? null,
    dueDate: instantOrNull(row.dueDate),
    recurringRuleId: row.recurringRuleId ?? null,
    paidForDateTime: instantOrNull(row.paidForDateTime),
    attachmentUrl: row.attachmentUrl ?? null,
    loanId: row.loanId ?? null,
    loanRecordId: row.loanRecordId ?? null,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toTransactionRow(value: Transaction): TransactionRow {
  return {
    ...value,
    dateTime: msOrNull(value.dateTime),
    dueDate: msOrNull(value.dueDate),
    paidForDateTime: msOrNull(value.paidForDateTime),
    isSynced: fromBoolean(value.isSynced),
    isDeleted: fromBoolean(value.isDeleted),
  };
}

async function findMany(db: Db, sql: string, params: Params = {}): Promise<Transaction[]> {
  return (await db.queryAll<TransactionRow>(sql, params)).map(toTransaction);
}

async function findOne(db: Db, sql: string, params: Params = {}): Promise<Transaction | null> {
  const row = await db.queryFirst<TransactionRow>(sql, params);
  return row == null ? null : toTransaction(row);
}

async function count(db: Db, sql: string, params: Params = {}): Promise<number> {
  return (await db.queryScalar<number>(sql, params)) ?? 0;
}

/** `startDate`/`endDate` → their column values. */
function between(startDate: Instant, endDate: Instant): Params {
  return { startDate: instantToEpochMilli(startDate), endDate: instantToEpochMilli(endDate) };
}

// ---------------------------------------------------------------- reads (TransactionDao)

// Every ORDER BY ends with `rowid`: rows with the same time keep the order they had before the indexes
// (`fernIndexes.ts`; an index scan returns ties in another order).

/** The columns a balance needs (`accounts/logic/accountBalances`). */
export type BalanceRow = Pick<Transaction, 'accountId' | 'type' | 'amount' | 'toAccountId' | 'toAmount'>;

/** The live rows dated in the range, only the columns a balance needs (one narrow scan instead of full rows). */
export async function findBalanceRowsBetween(
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<BalanceRow[]> {
  return db.queryAll<BalanceRow>(
    'SELECT accountId, type, amount, toAccountId, toAmount FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate',
    between(startDate, endDate),
  );
}

/** The date of the first row dated after `after` (not deleted): where balances up to `after` stop being current. */
export async function findFirstDateAfter(after: Instant, db: Db = appDb): Promise<Instant | null> {
  return instantOrNull(
    await db.queryScalar<number>('SELECT MIN(dateTime) FROM transactions WHERE isDeleted = 0 AND dateTime > :after', {
      after: instantToEpochMilli(after),
    }),
  );
}

/** `findBalanceRowsBetween` of one account: its own rows and the transfers to it. */
export async function findAccountBalanceRowsBetween(
  accountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<BalanceRow[]> {
  return db.queryAll<BalanceRow>(
    "SELECT accountId, type, amount, toAccountId, toAmount FROM transactions WHERE isDeleted = 0 AND (accountId = :accountId OR (type = 'TRANSFER' AND toAccountId = :accountId)) AND dateTime >= :startDate AND dateTime <= :endDate",
    { accountId, ...between(startDate, endDate) },
  );
}

export async function findAll(db: Db = appDb): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE isDeleted = 0 ORDER BY dateTime DESC, dueDate ASC, rowid');
}

/** `findAll` limited to the rows whose time (`dateTime`, else `dueDate`) is in the range, both ends included. */
export async function findAllWithTimeBetween(
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND ((dateTime >= :startDate AND dateTime <= :endDate) OR (dateTime IS NULL AND dueDate >= :startDate AND dueDate <= :endDate)) ORDER BY dateTime DESC, dueDate ASC, rowid',
    between(startDate, endDate),
  );
}

/** `findByIds` for any number of ids (in chunks: one bound parameter per id). */
export async function findByIdsChunked(ids: readonly string[], db: Db = appDb): Promise<Transaction[]> {
  const out: Transaction[] = [];
  for (let i = 0; i < ids.length; i += 500) out.push(...(await findByIds(ids.slice(i, i + 500), db)));
  return out;
}

/** @deprecated legacy */
export async function findAll_LIMIT_1(db: Db = appDb): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE isDeleted = 0 LIMIT 1');
}

export async function findAllByType(type: TransactionType, db: Db = appDb): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type ORDER BY dateTime DESC, rowid', {
    type,
  });
}

export async function findAllByTypeAndAccount(
  type: TransactionType,
  accountId: string,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId ORDER BY dateTime DESC, rowid',
    { type, accountId },
  );
}

export async function findAllByTypeAndAccountBetween(
  type: TransactionType,
  accountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { type, accountId, ...between(startDate, endDate) },
  );
}

export async function findAllTransfersToAccount(
  toAccountId: string,
  type: TransactionType = TransactionType.TRANSFER,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId ORDER BY dateTime DESC, rowid',
    { toAccountId, type },
  );
}

export async function findAllTransfersToAccountBetween(
  toAccountId: string,
  startDate: Instant,
  endDate: Instant,
  type: TransactionType = TransactionType.TRANSFER,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { toAccountId, ...between(startDate, endDate), type },
  );
}

export async function findAllBetween(startDate: Instant, endDate: Instant, db: Db = appDb): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    between(startDate, endDate),
  );
}

export async function findAllByAccountAndBetween(
  accountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { accountId, ...between(startDate, endDate) },
  );
}

export async function findAllByCategoryAndBetween(
  categoryId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { categoryId, ...between(startDate, endDate) },
  );
}

export async function findAllUnspecifiedAndBetween(
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    between(startDate, endDate),
  );
}

export async function findAllByCategoryAndTypeAndBetween(
  categoryId: string,
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { categoryId, type, ...between(startDate, endDate) },
  );
}

export async function findAllUnspecifiedAndTypeAndBetween(
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid',
    { type, ...between(startDate, endDate) },
  );
}

/** The transfers to the account dated in the range (a leftover `toAccountId` on another type doesn't count). */
export async function findAllTransfersToAccountAndBetween(
  toAccountId: string,
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    "SELECT * FROM transactions WHERE isDeleted = 0 AND type = 'TRANSFER' AND toAccountId = :toAccountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC, rowid",
    { toAccountId, ...between(startDate, endDate) },
  );
}

export async function findAllDueToBetween(
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate ORDER BY dueDate ASC, rowid',
    between(startDate, endDate),
  );
}

export async function findAllDueToBetweenByCategory(
  startDate: Instant,
  endDate: Instant,
  categoryId: string,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId = :categoryId) ORDER BY dateTime DESC, dueDate ASC, rowid',
    { ...between(startDate, endDate), categoryId },
  );
}

export async function findAllDueToBetweenByCategoryUnspecified(
  startDate: Instant,
  endDate: Instant,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId IS NULL) ORDER BY dateTime DESC, dueDate ASC, rowid',
    between(startDate, endDate),
  );
}

export async function findAllDueToBetweenByAccount(
  startDate: Instant,
  endDate: Instant,
  accountId: string,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND accountId = :accountId ORDER BY dateTime DESC, dueDate ASC, rowid',
    { ...between(startDate, endDate), accountId },
  );
}

export async function findAllByRecurringRuleId(recurringRuleId: string, db: Db = appDb): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC, rowid',
    { recurringRuleId },
  );
}

export async function findAllBetweenAndType(
  startDate: Instant,
  endDate: Instant,
  type: TransactionType,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND type = :type ORDER BY dateTime DESC, rowid',
    { ...between(startDate, endDate), type },
  );
}

export async function findAllBetweenAndRecurringRuleId(
  startDate: Instant,
  endDate: Instant,
  recurringRuleId: string,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC, rowid',
    { ...between(startDate, endDate), recurringRuleId },
  );
}

/** The skipped occurrences of a recurring rule (deleted planned rows, see the header). */
export async function findSkippedByRecurringRuleId(recurringRuleId: string, db: Db = appDb): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 1 AND recurringRuleId = :recurringRuleId AND dateTime IS NULL',
    { recurringRuleId },
  );
}

/** Every skipped occurrence of a recurring rule (for the backup). */
export async function findAllSkippedPlanned(db: Db = appDb): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 1 AND recurringRuleId IS NOT NULL AND dateTime IS NULL AND dueDate IS NOT NULL',
  );
}

/** Every transaction id, deleted rows included (the CSV import's duplicate check). */
export async function findAllIds(db: Db = appDb): Promise<string[]> {
  return (await db.queryAll<{ id: string }>('SELECT id FROM transactions')).map((it) => it.id);
}

export async function findById(id: string, db: Db = appDb): Promise<Transaction | null> {
  return findOne(db, 'SELECT * FROM transactions WHERE id = :id', { id });
}

export async function findByIds(ids: readonly string[], db: Db = appDb): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE id in (:ids)', { ids });
}

export async function findByIsSyncedAndIsDeleted(
  synced: boolean,
  deleted = false,
  db: Db = appDb,
): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE isSynced = :synced AND isDeleted = :deleted', {
    synced,
    deleted,
  });
}

export async function countHappenedTransactions(db: Db = appDb): Promise<number> {
  return count(db, 'SELECT COUNT(*) FROM transactions WHERE isDeleted = 0 AND dateTime IS NOT null');
}

// Smart title suggestions

/** A title as stored, how many live transactions use it and when it was last used (epoch millis; title suggestions). */
export interface TitleUsage {
  readonly title: string;
  readonly uses: number;
  readonly lastUsed: number;
}

const TITLE_USAGE = `SELECT title, COUNT(*) AS uses, MAX(COALESCE(dateTime, dueDate, 0)) AS lastUsed FROM transactions
  WHERE isDeleted = 0 AND title IS NOT NULL AND TRIM(title) != ''`;

/** The titles starting with `prefix` (SQLite LIKE: ASCII case-insensitive), with their use. */
export async function titleUsagesStartingWith(prefix: string, db: Db = appDb): Promise<TitleUsage[]> {
  return db.queryAll<TitleUsage>(`${TITLE_USAGE} AND title LIKE :pattern GROUP BY title`, {
    pattern: `${prefix}%`,
  });
}

/** The titles used in a category, with their use. */
export async function titleUsagesInCategory(categoryId: string, db: Db = appDb): Promise<TitleUsage[]> {
  return db.queryAll<TitleUsage>(`${TITLE_USAGE} AND categoryId = :categoryId GROUP BY title`, { categoryId });
}

/** The titles used in an account, with their use. */
export async function titleUsagesInAccount(accountId: string, db: Db = appDb): Promise<TitleUsage[]> {
  return db.queryAll<TitleUsage>(`${TITLE_USAGE} AND accountId = :accountId GROUP BY title`, { accountId });
}

export async function findAllByAccount(accountId: string, db: Db = appDb): Promise<Transaction[]> {
  return findMany(
    db,
    'SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId ORDER BY dateTime DESC, rowid',
    {
      accountId,
    },
  );
}

export async function findLoanTransaction(loanId: string, db: Db = appDb): Promise<Transaction | null> {
  return findOne(db, 'SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId AND loanRecordId IS NULL', {
    loanId,
  });
}

export async function findLoanRecordTransaction(loanRecordId: string, db: Db = appDb): Promise<Transaction | null> {
  return findOne(db, 'SELECT * FROM transactions WHERE isDeleted = 0 AND loanRecordId = :loanRecordId', {
    loanRecordId,
  });
}

/** `findLoanRecordTransaction` of many records at once: each record id → its first row. */
export async function findLoanRecordTransactions(
  loanRecordIds: readonly string[],
  db: Db = appDb,
): Promise<Map<string, Transaction>> {
  const out = new Map<string, Transaction>();
  for (let i = 0; i < loanRecordIds.length; i += 500) {
    const rows = await findMany(
      db,
      'SELECT * FROM transactions WHERE isDeleted = 0 AND loanRecordId IN (:ids) ORDER BY rowid',
      { ids: loanRecordIds.slice(i, i + 500) },
    );
    for (const row of rows) if (row.loanRecordId != null && !out.has(row.loanRecordId)) out.set(row.loanRecordId, row);
  }
  return out;
}

export async function findAllByLoanId(loanId: string, db: Db = appDb): Promise<Transaction[]> {
  return findMany(db, 'SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId', { loanId });
}

// ---------------------------------------------------------------- writes (WriteTransactionDao)

const UPSERT = upsertSql(TRANSACTIONS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Transaction, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Transaction[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    TRANSACTIONS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toTransactionRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

/** Deletes the planned (not yet paid: no `dateTime`) transactions of a recurring rule, skipped ones included. */
export async function deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL', {
    recurringRuleId,
  });
}

/** Deletes the planned (not yet paid) transactions of a recurring rule, keeping the skipped ones (regeneration). */
export async function deleteUnskippedPlannedByRecurringRuleId(recurringRuleId: string, db: Db = appDb): Promise<void> {
  await db.execute(
    'DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL AND isDeleted = 0',
    { recurringRuleId },
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM transactions WHERE id = :id', { id });
}

/**
 * Before deleting an account: its transfers with other accounts become the other account's own transaction, with
 * the amount on that account's side — a transfer to the other account an income of `toAmount` (`amount` when that
 * isn't positive, like the repository form), a transfer from it an expense of `amount`. Transfers within the account
 * stay (deleted with it). One without a title gets `titles.income` / `titles.expense` ("Transfer from / to <name>").
 */
export async function detachTransfersOfAccount(
  accountId: string,
  titles: { readonly income: string; readonly expense: string },
  db: Db = appDb,
): Promise<void> {
  await db.execute(
    "UPDATE transactions SET type = 'INCOME', accountId = toAccountId, amount = CASE WHEN toAmount > 0 THEN toAmount ELSE amount END, toAccountId = NULL, toAmount = NULL, title = CASE WHEN title IS NULL OR trim(title) = '' THEN :title ELSE title END, isSynced = 0 WHERE type = 'TRANSFER' AND accountId = :accountId AND toAccountId IS NOT NULL AND toAccountId != :accountId",
    { accountId, title: titles.income },
  );
  await db.execute(
    "UPDATE transactions SET type = 'EXPENSE', toAccountId = NULL, toAmount = NULL, title = CASE WHEN title IS NULL OR trim(title) = '' THEN :title ELSE title END, isSynced = 0 WHERE type = 'TRANSFER' AND toAccountId = :accountId AND accountId != :accountId",
    { accountId, title: titles.expense },
  );
}

export async function deleteAllByAccountId(accountId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM transactions WHERE accountId = :accountId', { accountId });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM transactions');
}
