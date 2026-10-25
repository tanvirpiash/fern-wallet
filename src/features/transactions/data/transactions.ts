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
import { execute, executeMany, queryAll, queryFirst, queryScalar, type Params } from '@ivy/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@ivy/core/db/sql';
import { epochMilliToInstant, instantToEpochMilli } from '@ivy/core/time/dbTime';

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

async function findMany(sql: string, params: Params = {}): Promise<Transaction[]> {
  return (await queryAll<TransactionRow>(sql, params)).map(toTransaction);
}

async function findOne(sql: string, params: Params = {}): Promise<Transaction | null> {
  const row = await queryFirst<TransactionRow>(sql, params);
  return row == null ? null : toTransaction(row);
}

async function count(sql: string, params: Params = {}): Promise<number> {
  return (await queryScalar<number>(sql, params)) ?? 0;
}

/** `startDate`/`endDate` → their column values. */
function between(startDate: Instant, endDate: Instant): Params {
  return { startDate: instantToEpochMilli(startDate), endDate: instantToEpochMilli(endDate) };
}

// ---------------------------------------------------------------- reads (TransactionDao)

export async function findAll(): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isDeleted = 0 ORDER BY dateTime DESC, dueDate ASC');
}

/** @deprecated legacy */
export async function findAll_LIMIT_1(): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isDeleted = 0 LIMIT 1');
}

export async function findAllByType(type: TransactionType): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type ORDER BY dateTime DESC', { type });
}

export async function findAllByTypeAndAccount(type: TransactionType, accountId: string): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId ORDER BY dateTime DESC',
    { type, accountId },
  );
}

export async function findAllByTypeAndAccountBetween(
  type: TransactionType,
  accountId: string,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { type, accountId, ...between(startDate, endDate) },
  );
}

export async function findAllTransfersToAccount(
  toAccountId: string,
  type: TransactionType = TransactionType.TRANSFER,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId ORDER BY dateTime DESC',
    { toAccountId, type },
  );
}

export async function findAllTransfersToAccountBetween(
  toAccountId: string,
  startDate: Instant,
  endDate: Instant,
  type: TransactionType = TransactionType.TRANSFER,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { toAccountId, ...between(startDate, endDate), type },
  );
}

export async function findAllBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    between(startDate, endDate),
  );
}

export async function findAllByAccountAndBetween(
  accountId: string,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { accountId, ...between(startDate, endDate) },
  );
}

export async function findAllByCategoryAndBetween(
  categoryId: string,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { categoryId, ...between(startDate, endDate) },
  );
}

export async function findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    between(startDate, endDate),
  );
}

export async function findAllByCategoryAndTypeAndBetween(
  categoryId: string,
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { categoryId, type, ...between(startDate, endDate) },
  );
}

export async function findAllUnspecifiedAndTypeAndBetween(
  type: TransactionType,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { type, ...between(startDate, endDate) },
  );
}

export async function findAllToAccountAndBetween(
  toAccountId: string,
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND toAccountId = :toAccountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
    { toAccountId, ...between(startDate, endDate) },
  );
}

export async function findAllDueToBetween(startDate: Instant, endDate: Instant): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate ORDER BY dueDate ASC',
    between(startDate, endDate),
  );
}

export async function findAllDueToBetweenByCategory(
  startDate: Instant,
  endDate: Instant,
  categoryId: string,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId = :categoryId) ORDER BY dateTime DESC, dueDate ASC',
    { ...between(startDate, endDate), categoryId },
  );
}

export async function findAllDueToBetweenByCategoryUnspecified(
  startDate: Instant,
  endDate: Instant,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId IS NULL) ORDER BY dateTime DESC, dueDate ASC',
    between(startDate, endDate),
  );
}

export async function findAllDueToBetweenByAccount(
  startDate: Instant,
  endDate: Instant,
  accountId: string,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND accountId = :accountId ORDER BY dateTime DESC, dueDate ASC',
    { ...between(startDate, endDate), accountId },
  );
}

export async function findAllByRecurringRuleId(recurringRuleId: string): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC',
    { recurringRuleId },
  );
}

export async function findAllBetweenAndType(
  startDate: Instant,
  endDate: Instant,
  type: TransactionType,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND type = :type ORDER BY dateTime DESC',
    { ...between(startDate, endDate), type },
  );
}

export async function findAllBetweenAndRecurringRuleId(
  startDate: Instant,
  endDate: Instant,
  recurringRuleId: string,
): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC',
    { ...between(startDate, endDate), recurringRuleId },
  );
}

/** The skipped occurrences of a recurring rule (deleted planned rows, see the header). */
export async function findSkippedByRecurringRuleId(recurringRuleId: string): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 1 AND recurringRuleId = :recurringRuleId AND dateTime IS NULL',
    { recurringRuleId },
  );
}

/** Every skipped occurrence of a recurring rule (for the backup). */
export async function findAllSkippedPlanned(): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 1 AND recurringRuleId IS NOT NULL AND dateTime IS NULL AND dueDate IS NOT NULL',
  );
}

/** Every transaction id, deleted rows included (the CSV import's duplicate check). */
export async function findAllIds(): Promise<string[]> {
  return (await queryAll<{ id: string }>('SELECT id FROM transactions')).map((it) => it.id);
}

export async function findById(id: string): Promise<Transaction | null> {
  return findOne('SELECT * FROM transactions WHERE id = :id', { id });
}

export async function findByIds(ids: readonly string[]): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE id in (:ids)', { ids });
}

export async function findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isSynced = :synced AND isDeleted = :deleted', { synced, deleted });
}

export async function countHappenedTransactions(): Promise<number> {
  return count('SELECT COUNT(*) FROM transactions WHERE isDeleted = 0 AND dateTime IS NOT null');
}

// Smart title suggestions

export async function findAllByTitleMatchingPattern(pattern: string): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE title LIKE :pattern AND isDeleted = 0', { pattern });
}

export async function countByTitleMatchingPattern(pattern: string): Promise<number> {
  return count('SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND isDeleted = 0', { pattern });
}

export async function findAllByCategory(categoryId: string): Promise<Transaction[]> {
  return findMany(
    'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) ORDER BY dateTime DESC',
    { categoryId },
  );
}

export async function countByTitleMatchingPatternAndCategoryId(pattern: string, categoryId: string): Promise<number> {
  return count(
    'SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND categoryId = :categoryId AND isDeleted = 0',
    { pattern, categoryId },
  );
}

export async function findAllByAccount(accountId: string): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId ORDER BY dateTime DESC', {
    accountId,
  });
}

export async function countByTitleMatchingPatternAndAccountId(pattern: string, accountId: string): Promise<number> {
  return count(
    'SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND accountId = :accountId AND isDeleted = 0',
    { pattern, accountId },
  );
}

export async function findLoanTransaction(loanId: string): Promise<Transaction | null> {
  return findOne('SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId AND loanRecordId IS NULL', {
    loanId,
  });
}

export async function findLoanRecordTransaction(loanRecordId: string): Promise<Transaction | null> {
  return findOne('SELECT * FROM transactions WHERE isDeleted = 0 AND loanRecordId = :loanRecordId', { loanRecordId });
}

export async function findAllByLoanId(loanId: string): Promise<Transaction[]> {
  return findMany('SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId', { loanId });
}

// ---------------------------------------------------------------- writes (WriteTransactionDao)

const UPSERT = upsertSql(TRANSACTIONS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Transaction): Promise<void> {
  await saveMany([value]);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Transaction[]): Promise<void> {
  await executeMany(
    TRANSACTIONS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toTransactionRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

/** Deletes the planned (not yet paid: no `dateTime`) transactions of a recurring rule, skipped ones included. */
export async function deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: string): Promise<void> {
  await execute('DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL', {
    recurringRuleId,
  });
}

/** Deletes the planned (not yet paid) transactions of a recurring rule, keeping the skipped ones (regeneration). */
export async function deleteUnskippedPlannedByRecurringRuleId(recurringRuleId: string): Promise<void> {
  await execute(
    'DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL AND isDeleted = 0',
    { recurringRuleId },
  );
}

export async function deleteById(id: string): Promise<void> {
  await execute('DELETE FROM transactions WHERE id = :id', { id });
}

export async function deleteAllByAccountId(accountId: string): Promise<void> {
  await execute('DELETE FROM transactions WHERE accountId = :accountId', { accountId });
}

export async function deleteAll(): Promise<void> {
  await execute('DELETE FROM transactions');
}
