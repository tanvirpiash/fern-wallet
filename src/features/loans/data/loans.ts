/**
 * The `loans` table (Kotlin `LoanDao` + `WriteLoanDao`). `dateTime` is a `LocalDateTime` column (UTC-based epoch
 * millis): a wall-clock date-time in the app zone, never shifted (`@ivy/core/time/clock`). `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import type { LocalDateTime } from '@js-joda/core';
import { execute, executeMany, queryAll, queryFirst, queryScalar } from '@ivy/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@ivy/core/db/sql';
import { epochMilliToLocalDateTime, localDateTimeToEpochMilli } from '@ivy/core/time/dbTime';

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

export async function findAll(): Promise<Loan[]> {
  const rows = await queryAll<LoanRow>('SELECT * FROM loans WHERE isDeleted = 0 ORDER BY orderNum ASC');
  return rows.map(toLoan);
}

export async function findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Promise<Loan[]> {
  const rows = await queryAll<LoanRow>('SELECT * FROM loans WHERE isSynced = :synced AND isDeleted = :deleted', {
    synced,
    deleted,
  });
  return rows.map(toLoan);
}

export async function findById(id: string): Promise<Loan | null> {
  const row = await queryFirst<LoanRow>('SELECT * FROM loans WHERE id = :id', { id });
  return row == null ? null : toLoan(row);
}

export async function findMaxOrderNum(): Promise<number | null> {
  return queryScalar<number>('SELECT MAX(orderNum) FROM loans');
}

// ---------------------------------------------------------------- writes (WriteLoanDao)

const UPSERT = upsertSql(LOANS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Loan): Promise<void> {
  await saveMany([value]);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Loan[]): Promise<void> {
  await executeMany(
    LOANS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toLoanRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string): Promise<void> {
  await execute('DELETE FROM loans WHERE id = :id', { id });
}

export async function deleteAll(): Promise<void> {
  await execute('DELETE FROM loans');
}
