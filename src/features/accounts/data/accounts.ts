/**
 * The `accounts` table (Kotlin `AccountDao` + `WriteAccountDao`). `isSynced`/`isDeleted` are obsolete cloud-sync
 * columns kept for backwards compatibility.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { cachedRead } from '@fern/core/db/readCache';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';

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

// The live accounts and every row by id are kept until the next write to the table (`cachedRead`): screens look them
// up many times per load.

const liveAccounts = cachedRead([ACCOUNTS_TABLE], async (db) =>
  (await db.queryAll<AccountRow>('SELECT * FROM accounts WHERE isDeleted = 0 ORDER BY orderNum ASC')).map(toAccount),
);

const accountsById = cachedRead([ACCOUNTS_TABLE], async (db) => {
  const rows = await db.queryAll<AccountRow>('SELECT * FROM accounts');
  return new Map(rows.map((row) => [row.id, toAccount(row)])) as ReadonlyMap<string, Account>;
});

export async function findAll(deleted = false, db: Db = appDb): Promise<Account[]> {
  if (!deleted) return [...(await liveAccounts(db))];
  const rows = await db.queryAll<AccountRow>('SELECT * FROM accounts WHERE isDeleted = 1 ORDER BY orderNum ASC');
  return rows.map(toAccount);
}

export async function findById(id: string, db: Db = appDb): Promise<Account | null> {
  return (await accountsById(db)).get(id) ?? null;
}

export async function findMaxOrderNum(db: Db = appDb): Promise<number | null> {
  return db.queryScalar<number>('SELECT MAX(orderNum) FROM accounts');
}

// ---------------------------------------------------------------- writes (WriteAccountDao)

const UPSERT = upsertSql(ACCOUNTS_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Account, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Account[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    ACCOUNTS_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toAccountRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM accounts WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM accounts');
}
