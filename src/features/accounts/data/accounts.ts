/**
 * The `accounts` table (Kotlin `AccountDao` + `WriteAccountDao`). `isSynced`/`isDeleted` are obsolete cloud-sync
 * columns kept for backwards compatibility.
 */
import { execute, executeMany, queryAll, queryFirst, queryScalar } from '@ivy/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@ivy/core/db/sql';

export const ACCOUNTS_TABLE = 'accounts';

export interface Account {
  readonly name: string;
  readonly currency: string | null;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly includeInBalance: boolean;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface AccountRow {
  readonly name: string;
  readonly currency: string | null;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly includeInBalance: number;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = [
  'name',
  'currency',
  'color',
  'icon',
  'orderNum',
  'includeInBalance',
  'isSynced',
  'isDeleted',
  'id',
] as const;

export function toAccount(row: AccountRow): Account {
  return {
    name: row.name,
    currency: row.currency ?? null,
    color: row.color,
    icon: row.icon ?? null,
    orderNum: row.orderNum ?? 0,
    includeInBalance: toBoolean(row.includeInBalance, true),
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toAccountRow(value: Account): AccountRow {
  return {
    ...value,
    includeInBalance: fromBoolean(value.includeInBalance),
    isSynced: fromBoolean(value.isSynced),
    isDeleted: fromBoolean(value.isDeleted),
  };
}

// ---------------------------------------------------------------- reads (AccountDao)

export async function findAll(deleted = false): Promise<Account[]> {
  const rows = await queryAll<AccountRow>('SELECT * FROM accounts WHERE isDeleted = :deleted ORDER BY orderNum ASC', {
    deleted,
  });
  return rows.map(toAccount);
}

export async function findById(id: string): Promise<Account | null> {
  const row = await queryFirst<AccountRow>('SELECT * FROM accounts WHERE id = :id', { id });
  return row == null ? null : toAccount(row);
}

export async function findMaxOrderNum(): Promise<number | null> {
  return queryScalar<number>('SELECT MAX(orderNum) FROM accounts');
}

// ---------------------------------------------------------------- writes (WriteAccountDao)

const UPSERT = upsertSql(ACCOUNTS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Account): Promise<void> {
  await saveMany([value]);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Account[]): Promise<void> {
  await executeMany(
    ACCOUNTS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toAccountRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string): Promise<void> {
  await execute('DELETE FROM accounts WHERE id = :id', { id });
}

export async function deleteAll(): Promise<void> {
  await execute('DELETE FROM accounts');
}
