/**
 * The `budgets` table (Kotlin `BudgetDao` + `WriteBudgetDao`). Category/account ids are stored comma-separated in
 * `categoryIdsSerialized`/`accountIdsSerialized`. `isSynced`/`isDeleted` are obsolete cloud-sync columns.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';

export const BUDGETS_TABLE = 'budgets';

export interface Budget {
  readonly name: string;
  readonly amount: number;
  readonly categoryIdsSerialized: string | null;
  readonly accountIdsSerialized: string | null;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly orderId: number;
  readonly id: string;
}

export interface BudgetRow {
  readonly name: string;
  readonly amount: number;
  readonly categoryIdsSerialized: string | null;
  readonly accountIdsSerialized: string | null;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly orderId: number;
  readonly id: string;
}

const COLUMNS = [
  'name',
  'amount',
  'categoryIdsSerialized',
  'accountIdsSerialized',
  'isSynced',
  'isDeleted',
  'orderId',
  'id',
] as const;

export function toBudget(row: BudgetRow): Budget {
  return {
    name: row.name,
    amount: row.amount,
    categoryIdsSerialized: row.categoryIdsSerialized ?? null,
    accountIdsSerialized: row.accountIdsSerialized ?? null,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    orderId: row.orderId,
    id: row.id,
  };
}

export function toBudgetRow(value: Budget): BudgetRow {
  return { ...value, isSynced: fromBoolean(value.isSynced), isDeleted: fromBoolean(value.isDeleted) };
}

// ---------------------------------------------------------------- reads (BudgetDao)

export async function findAll(db: Db = appDb): Promise<Budget[]> {
  const rows = await db.queryAll<BudgetRow>('SELECT * FROM budgets WHERE isDeleted = 0 ORDER BY orderId ASC');
  return rows.map(toBudget);
}

export async function findByIsSyncedAndIsDeleted(synced: boolean, deleted = false, db: Db = appDb): Promise<Budget[]> {
  const rows = await db.queryAll<BudgetRow>('SELECT * FROM budgets WHERE isSynced = :synced AND isDeleted = :deleted', {
    synced,
    deleted,
  });
  return rows.map(toBudget);
}

export async function findById(id: string, db: Db = appDb): Promise<Budget | null> {
  const row = await db.queryFirst<BudgetRow>('SELECT * FROM budgets WHERE id = :id', { id });
  return row == null ? null : toBudget(row);
}

export async function findMaxOrderNum(db: Db = appDb): Promise<number | null> {
  return db.queryScalar<number>('SELECT MAX(orderId) FROM budgets');
}

// ---------------------------------------------------------------- writes (WriteBudgetDao)

const UPSERT = upsertSql(BUDGETS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Budget, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Budget[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    BUDGETS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toBudgetRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM budgets WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM budgets');
}
