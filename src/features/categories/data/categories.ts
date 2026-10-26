/**
 * The `categories` table (Kotlin `CategoryDao` + `WriteCategoryDao`). `isSynced`/`isDeleted` are obsolete cloud-sync
 * columns kept for backwards compatibility.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { fromBoolean, toBoolean, upsertSql } from '@fern/core/db/sql';

export const CATEGORIES_TABLE = 'categories';

export interface Category {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly isSynced: boolean;
  readonly isDeleted: boolean;
  readonly id: string;
}

export interface CategoryRow {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly isSynced: number;
  readonly isDeleted: number;
  readonly id: string;
}

const COLUMNS = ['name', 'color', 'icon', 'orderNum', 'isSynced', 'isDeleted', 'id'] as const;

export function toCategory(row: CategoryRow): Category {
  return {
    name: row.name,
    color: row.color,
    icon: row.icon ?? null,
    orderNum: row.orderNum ?? 0,
    isSynced: toBoolean(row.isSynced),
    isDeleted: toBoolean(row.isDeleted),
    id: row.id,
  };
}

export function toCategoryRow(value: Category): CategoryRow {
  return { ...value, isSynced: fromBoolean(value.isSynced), isDeleted: fromBoolean(value.isDeleted) };
}

// ---------------------------------------------------------------- reads (CategoryDao)

export async function findAll(deleted = false, db: Db = appDb): Promise<Category[]> {
  const rows = await db.queryAll<CategoryRow>(
    'SELECT * FROM categories WHERE isDeleted = :deleted ORDER BY orderNum ASC',
    { deleted },
  );
  return rows.map(toCategory);
}

export async function findById(id: string, db: Db = appDb): Promise<Category | null> {
  const row = await db.queryFirst<CategoryRow>('SELECT * FROM categories WHERE id = :id', { id });
  return row == null ? null : toCategory(row);
}

export async function findMaxOrderNum(db: Db = appDb): Promise<number | null> {
  return db.queryScalar<number>('SELECT MAX(orderNum) FROM categories');
}

// ---------------------------------------------------------------- writes (WriteCategoryDao)

const UPSERT = upsertSql(CATEGORIES_TABLE, COLUMNS, ['id']);

/** `@Upsert` */
export async function save(value: Category, db: Db = appDb): Promise<void> {
  await saveMany([value], db);
}

/** `@Upsert` (one transaction) */
export async function saveMany(values: readonly Category[], db: Db = appDb): Promise<void> {
  await db.executeMany(
    CATEGORIES_TABLE,
    UPSERT,
    values.map((v) => {
      const row = toCategoryRow(v);
      return COLUMNS.map((c) => row[c]);
    }),
  );
}

export async function deleteById(id: string, db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM categories WHERE id = :id', { id });
}

export async function deleteAll(db: Db = appDb): Promise<void> {
  await db.execute('DELETE FROM categories');
}
