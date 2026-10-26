/**
 * The `loan_records` table (Kotlin `LoanRecordDao` + `WriteLoanRecordDao`). `dateTime` is an `Instant` column (epoch
 * millis). `loanRecordType` defaults to DECREASE (records from before issue 2740 were all decreases).
 * `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';
import { epochMilliToInstant, instantToEpochMilli } from '@fern/core/time/dbTime';

export enum LoanRecordType {
  INCREASE = 'INCREASE',
  DECREASE = 'DECREASE',
}

export const LOAN_RECORDS_TABLE = 'loan_records';

export interface LoanRecord {
  readonly loanId: string;
  readonly amount: number;
  readonly note: string | null;
  readonly dateTime: Instant;
  readonly interest: boolean;
  readonly accountId: string | null;
  /** the amount converted to the loan's currency, when the record's account has another currency */
  readonly convertedAmount: number | null;
  readonly loanRecordType: LoanRecordType;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface LoanRecordRow {
  readonly loanId: string;
  readonly amount: number;
  readonly note: string | null;
  readonly dateTime: number;
  readonly interest: number;
  readonly accountId: string | null;
  readonly convertedAmount: number | null;
  readonly loanRecordType: string;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = [
  'loanId',
  'amount',
  'note',
  'dateTime',
  'interest',
  'accountId',
  'convertedAmount',
  'loanRecordType',
  'isSynced',
  'isDeleted',
  'id',
] as const;

export function toLoanRecord(row: LoanRecordRow): LoanRecord {
  return {
    loanId: row.loanId,
    amount: row.amount,
    note: row.note ?? null,
    dateTime: epochMilliToInstant(row.dateTime),
    interest: toBoolean(row.interest),
    accountId: row.accountId ?? null,
    convertedAmount: row.convertedAmount ?? null,
    loanRecordType: (row.loanRecordType ?? LoanRecordType.DECREASE) as LoanRecordType,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toLoanRecordRow(value: LoanRecord): LoanRecordRow {
  return {
    ...value,
    dateTime: instantToEpochMilli(value.dateTime),
    interest: fromBoolean(value.interest),
    isSynced: fromBoolean(value.isSynced),
    isDeleted: fromBoolean(value.isDeleted),
  };
}

function toLoanRecords(rows: readonly LoanRecordRow[]): LoanRecord[] {
  return rows.map(toLoanRecord);
}

// ---------------------------------------------------------------- reads (LoanRecordDao)

export async function findAll(db: Db = appDb): Promise<LoanRecord[]> {
  return toLoanRecords(
    await db.queryAll<LoanRecordRow>('SELECT * FROM loan_records WHERE isDeleted = 0 ORDER BY dateTime DESC, rowid'),
  );
}

export async function findByIsSyncedAndIsDeleted(
  synced: boolean,
  deleted = false,
  db: Db = appDb,
): Promise<LoanRecord[]> {
  return toLoanRecords(
    await db.queryAll<LoanRecordRow>('SELECT * FROM loan_records WHERE isSynced = :synced AND isDeleted = :deleted', {
      synced,
      deleted,
    }),
  );
}

export async function findById(id: string, db: Db = appDb): Promise<LoanRecord | null> {
  const row = await db.queryFirst<LoanRecordRow>('SELECT * FROM loan_records WHERE id = :id', { id });
  return row == null ? null : toLoanRecord(row);
}

export async function findAllByLoanId(loanId: string, db: Db = appDb): Promise<LoanRecord[]> {
  return toLoanRecords(
    await db.queryAll<LoanRecordRow>(
      'SELECT * FROM loan_records WHERE loanId = :loanId AND isDeleted = 0 ORDER BY dateTime DESC, rowid',
      { loanId },
    ),
  );
}

/**
 * The (not deleted) records on `accountId` of (not deleted) loans (Fern: moved to another account before that one is
 * deleted).
 */
export async function findAllByAccountId(accountId: string, db: Db = appDb): Promise<LoanRecord[]> {
  return toLoanRecords(
    await db.queryAll<LoanRecordRow>(
      `SELECT * FROM loan_records WHERE accountId = :accountId AND isDeleted = 0
         AND loanId IN (SELECT id FROM loans WHERE isDeleted = 0) ORDER BY dateTime DESC`,
      { accountId },
    ),
  );
}

// ---------------------------------------------------------------- writes (WriteLoanRecordDao)

const UPSERT = upsertSql(LOAN_RECORDS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: LoanRecord, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly LoanRecord[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    LOAN_RECORDS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toLoanRecordRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM loan_records WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM loan_records');
}

export async function deleteAllByLoanId(loanId: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM loan_records WHERE loanId = :loanId', { loanId });
}
