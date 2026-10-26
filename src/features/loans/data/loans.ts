/**
 * The `loans` table (Kotlin `LoanDao` + `WriteLoanDao`). `dateTime` is a `LocalDateTime` column (UTC-based epoch
 * millis): a wall-clock date-time in the app zone, never shifted (`@fern/core/time/clock`). `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import type { LocalDateTime } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';
import { epochMilliToLocalDateTime, localDateTimeToEpochMilli } from '@fern/core/time/dbTime';

/** Borrowed or lent (stored by name). */
export enum LoanType {
  BORROW = 'BORROW',
  LEND = 'LEND',
}

export const LOANS_TABLE = 'loans';

export interface Loan {
  readonly name: string;
  readonly amount: number;
  readonly type: LoanType;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly accountId: string | null;
  readonly note: string | null;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly dateTime: LocalDateTime | null;
  readonly id: string;
}

export interface LoanRow {
  readonly name: string;
  readonly amount: number;
  readonly type: string;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly accountId: string | null;
  readonly note: string | null;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly dateTime: number | null;
  readonly id: string;
}

const COLUMNS = [
  'name',
  'amount',
  'type',
  'color',
  'icon',
  'orderNum',
  'accountId',
  'note',
  'isSynced',
  'isDeleted',
  'dateTime',
  'id',
] as const;

export function toLoan(row: LoanRow): Loan {
  return {
    name: row.name,
    amount: row.amount,
    type: row.type as LoanType,
    color: row.color ?? 0,
    icon: row.icon ?? null,
    orderNum: row.orderNum ?? 0,
    accountId: row.accountId ?? null,
    note: row.note ?? null,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    dateTime: row.dateTime == null ? null : epochMilliToLocalDateTime(row.dateTime),
    id: row.id,
  };
}

export function toLoanRow(value: Loan): LoanRow {
  return {
    ...value,
    isSynced: fromBoolean(value.isSynced),
    isDeleted: fromBoolean(value.isDeleted),
    dateTime: value.dateTime == null ? null : localDateTimeToEpochMilli(value.dateTime),
  };
}

// ---------------------------------------------------------------- reads (LoanDao)

export async function findAll(db: Db = appDb): Promise<Loan[]> {
  const rows = await db.queryAll<LoanRow>('SELECT * FROM loans WHERE isDeleted = 0 ORDER BY orderNum ASC');
  return rows.map(toLoan);
}

export async function findByIsSyncedAndIsDeleted(synced: boolean, deleted = false, db: Db = appDb): Promise<Loan[]> {
  const rows = await db.queryAll<LoanRow>('SELECT * FROM loans WHERE isSynced = :synced AND isDeleted = :deleted', {
    synced,
    deleted,
  });
  return rows.map(toLoan);
}

export async function findById(id: string, db: Db = appDb): Promise<Loan | null> {
  const row = await db.queryFirst<LoanRow>('SELECT * FROM loans WHERE id = :id', { id });
  return row == null ? null : toLoan(row);
}

/** The (not deleted) loans on `accountId` (Fern: moved to another account before that one is deleted). */
export async function findAllByAccountId(accountId: string, db: Db = appDb): Promise<Loan[]> {
  const rows = await db.queryAll<LoanRow>(
    'SELECT * FROM loans WHERE accountId = :accountId AND isDeleted = 0 ORDER BY orderNum ASC',
    { accountId },
  );
  return rows.map(toLoan);
}

/** How many (not deleted) loans are on `accountId` or have a (not deleted) record on it. */
export async function countByAccountId(accountId: string, db: Db = appDb): Promise<number> {
  return (
    (await db.queryScalar<number>(
      `SELECT COUNT(*) FROM loans WHERE isDeleted = 0 AND (accountId = :accountId OR id IN
         (SELECT loanId FROM loan_records WHERE accountId = :accountId AND isDeleted = 0))`,
      { accountId },
    )) ?? 0
  );
}

export async function findMaxOrderNum(db: Db = appDb): Promise<number | null> {
  return db.queryScalar<number>('SELECT MAX(orderNum) FROM loans');
}

// ---------------------------------------------------------------- writes (WriteLoanDao)

const UPSERT = upsertSql(LOANS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Loan, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Loan[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    LOANS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toLoanRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM loans WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM loans');
}
