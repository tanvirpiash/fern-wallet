/**
 * Creating and editing a category (Kotlin `CategoryCreator`). The new category goes last (`orderNum` = the highest +
 * 1; the first one gets 1, Kotlin's `findMaxOrderNum() ?: 0.0`).
 */
import * as Crypto from 'expo-crypto';
import { iconAsset, notBlankTrimmed } from '@fern/core/values';
import { categoryRow, findMaxCategoryOrderNum, saveCategory, type Category } from './categories';

/** What the category sheet creates (Kotlin `CreateCategoryData`; `color` is the ARGB int, `Color.toArgb()`). */
export interface CreateCategoryData {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
}

/** Kotlin `Double?.nextOrderNum()` */
const nextOrderNum = (max: number | null): number => (max != null ? max + 1 : 0.0);

/**
 * Kotlin `createCategory(data)`: saves a new category (name trimmed, icon normalized — an invalid icon is dropped);
 * returns it as stored, or null for a blank name or a failed write (logged).
 */
export async function createCategory(data: CreateCategoryData): Promise<Category | null> {
  const name = notBlankTrimmed(data.name);
  if (name == null) return null;

  try {
    const category: Category = {
      name,
      color: data.color,
      icon: iconAsset(data.icon),
      orderNum: nextOrderNum(await findMaxCategoryOrderNum()),
      isSynced: true,
      isDeleted: false,
      id: Crypto.randomUUID(),
    };
    await saveCategory(category);
    return categoryRow(category);
  } catch (e) {
    console.error(e); // e.printStackTrace()
    return null;
  }
}

/**
 * Kotlin `editCategory(updatedCategory)`: saves the category the way the domain mapping stores it (name trimmed, icon
 * normalized); a blank name is ignored. NOTE(port): the old TS bridge threw on a blank name / an icon with a space
 * (its domain conversion ran first); both are now handled like Kotlin's model (ignored / no icon).
 */
export async function editCategory(updatedCategory: Category): Promise<void> {
  const name = notBlankTrimmed(updatedCategory.name);
  if (name == null) return;
  try {
    await saveCategory({ ...updatedCategory, name, icon: iconAsset(updatedCategory.icon) });
  } catch (e) {
    console.error(e); // e.printStackTrace()
  }
}
