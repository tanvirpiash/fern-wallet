/**
 * Categories as the app uses them (Kotlin `CategoryRepository` + `CategoryMapper`): the table rows the old domain
 * mapping accepted, normalized like the domain `Category` — deleted rows and blank names are left out, the name is
 * trimmed and the icon is trimmed + lower case (null when invalid). Writes store a category the way `toEntity` did
 * (`isSynced = true`, `isDeleted = false`).
 */
import { appDb, type Db } from '@fern/core/db/database';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import * as categories from '../data/categories';
import type { Category } from '../data/categories';

export type { Category };

/** Kotlin `CategoryMapper.toDomain` (null = `Either.Left`). */
export function toValidCategory(row: Category): Category | null {
  if (row.isDeleted) return null;
  const name = notBlankTrimmed(row.name);
  if (name == null) return null;
  return { ...row, name, icon: iconAsset(row.icon) };
}

/** The valid categories of `rows`, by `orderNum` (stable). */
export function validCategories(rows: readonly Category[]): Category[] {
  return rows.flatMap((row) => toValidCategory(row) ?? []).sort((a, b) => a.orderNum - b.orderNum);
}

/** Kotlin `CategoryMapper.toEntity`: the row the repository writes for a category. */
export function categoryRow(category: Category): Category {
  return { ...category, isSynced: true, isDeleted: false };
}

/** Kotlin `CategoryRepository.findAll()`: the valid categories by `orderNum`. */
export async function findAllCategories(db: Db = appDb): Promise<Category[]> {
  return (await categories.findAll(false, db)).flatMap((row) => toValidCategory(row) ?? []);
}

/** Kotlin `CategoryRepository.findById(id)` */
export async function findCategory(id: string, db: Db = appDb): Promise<Category | null> {
  const row = await categories.findById(id, db);
  return row != null ? toValidCategory(row) : null;
}

/**
 * Kotlin `CategoryRepository.findMaxOrderNum()`: the highest `orderNum` in the table (deleted rows included), 0 when
 * there is none.
 */
export async function findMaxCategoryOrderNum(db: Db = appDb): Promise<number> {
  return (await categories.findMaxOrderNum(db)) ?? 0.0;
}

/** Kotlin `CategoryRepository.save(category)` */
export async function saveCategory(category: Category, db: Db = appDb): Promise<void> {
  await categories.save(categoryRow(category), db);
}

/** Kotlin `CategoryRepository.saveMany(categories)` */
export async function saveCategories(values: readonly Category[], db: Db = appDb): Promise<void> {
  await categories.saveMany(values.map(categoryRow), db);
}

/** Kotlin `CategoryRepository.deleteById(id)` */
export async function deleteCategory(id: string, db: Db = appDb): Promise<void> {
  await categories.deleteById(id, db);
}

/** Kotlin `CategoryRepository.deleteAll()` */
export async function deleteAllCategories(db: Db = appDb): Promise<void> {
  await categories.deleteAll(db);
}
