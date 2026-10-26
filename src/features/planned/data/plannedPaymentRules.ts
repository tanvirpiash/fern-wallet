/**
 * The `planned_payment_rules` table (Kotlin `PlannedPaymentRuleDao` + `WritePlannedPaymentRuleDao`). `startDate` is
 * an `Instant` column (epoch millis). `isSynced`/`isDeleted` are obsolete cloud-sync columns (but `isDeleted` still
 * filters the reads, and `deletedByAccountId` soft-deletes).
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';
import { epochMilliToInstant, instantToEpochMilli } from '@fern/core/time/dbTime';
import { TransactionType } from '@fern/features/transactions/data/transactions';

export { TransactionType };

/** How often a planned payment repeats (stored by name). */
export enum IntervalType {
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
  YEAR = 'YEAR',
}

export const PLANNED_PAYMENT_RULES_TABLE = 'planned_payment_rules';

export interface PlannedPaymentRule {
  readonly startDate: Instant | null;
  readonly intervalN: number | null;
  readonly intervalType: IntervalType | null;
  readonly oneTime: boolean;
  readonly type: TransactionType;
  readonly accountId: string;
  readonly amount: number;
  readonly categoryId: string | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface PlannedPaymentRuleRow {
  readonly startDate: number | null;
  readonly intervalN: number | null;
  readonly intervalType: string | null;
  readonly oneTime: number;
  readonly type: string;
  readonly accountId: string;
  readonly amount: number;
  readonly categoryId: string | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = [
  'startDate',
  'intervalN',
  'intervalType',
  'oneTime',
  'type',
  'accountId',
  'amount',
  'categoryId',
  'title',
  'description',
  'isSynced',
  'isDeleted',
  'id',
] as const;

export function toPlannedPaymentRule(row: PlannedPaymentRuleRow): PlannedPaymentRule {
  return {
    startDate: row.startDate == null ? null : epochMilliToInstant(row.startDate),
    intervalN: row.intervalN ?? null,
    intervalType: (row.intervalType ?? null) as IntervalType | null,
    oneTime: toBoolean(row.oneTime),
    type: row.type as TransactionType,
    accountId: row.accountId,
    amount: row.amount ?? 0,
    categoryId: row.categoryId ?? null,
    title: row.title ?? null,
    description: row.description ?? null,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toPlannedPaymentRuleRow(value: PlannedPaymentRule): PlannedPaymentRuleRow {
  return {
    ...value,
    startDate: value.startDate == null ? null : instantToEpochMilli(value.startDate),
    oneTime: fromBoolean(value.oneTime),
    isSynced: fromBoolean(value.isSynced),
    isDeleted: fromBoolean(value.isDeleted),
  };
}

function toRules(rows: readonly PlannedPaymentRuleRow[]): PlannedPaymentRule[] {
  return rows.map(toPlannedPaymentRule);
}

// ---------------------------------------------------------------- reads (PlannedPaymentRuleDao)

export async function findAll(db: Db = appDb): Promise<PlannedPaymentRule[]> {
  return toRules(
    await db.queryAll<PlannedPaymentRuleRow>(
      'SELECT * FROM planned_payment_rules WHERE isDeleted = 0 ORDER BY amount DESC, startDate ASC',
    ),
  );
}

export async function findByIsSyncedAndIsDeleted(
  synced: boolean,
  deleted = false,
  db: Db = appDb,
): Promise<PlannedPaymentRule[]> {
  return toRules(
    await db.queryAll<PlannedPaymentRuleRow>(
      'SELECT * FROM planned_payment_rules WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
    ),
  );
}

export async function findAllByOneTime(oneTime: boolean, db: Db = appDb): Promise<PlannedPaymentRule[]> {
  return toRules(
    await db.queryAll<PlannedPaymentRuleRow>(
      'SELECT * FROM planned_payment_rules WHERE isDeleted = 0 AND oneTime = :oneTime ORDER BY amount DESC, startDate ASC',
      { oneTime },
    ),
  );
}

export async function findById(id: string, db: Db = appDb): Promise<PlannedPaymentRule | null> {
  const row = await db.queryFirst<PlannedPaymentRuleRow>(
    'SELECT * FROM planned_payment_rules WHERE id = :id AND isDeleted = 0',
    { id },
  );
  return row == null ? null : toPlannedPaymentRule(row);
}

export async function countPlannedPayments(db: Db = appDb): Promise<number> {
  return (await db.queryScalar<number>('SELECT COUNT(*) FROM planned_payment_rules WHERE isDeleted = 0 ')) ?? 0;
}

// ---------------------------------------------------------------- writes (WritePlannedPaymentRuleDao)

const UPSERT = upsertSql(PLANNED_PAYMENT_RULES_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: PlannedPaymentRule, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly PlannedPaymentRule[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    PLANNED_PAYMENT_RULES_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toPlannedPaymentRuleRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

/** Soft delete: marks the account's rules deleted (and unsynced). */
export async function deletedByAccountId(accountId: string, db: Db = appDb): Promise<void> {
  await db.execute('UPDATE planned_payment_rules SET isDeleted = 1, isSynced = 0 WHERE accountId = :accountId', {
    accountId,
  });
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM planned_payment_rules WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM planned_payment_rules');
}
