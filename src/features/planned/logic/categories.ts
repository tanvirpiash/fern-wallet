/**
 * Categories as the planned-payment screens (and the shared Fern pickers / edit sheets) show them: the domain
 * `Category` of the Kotlin `CategoryRepository` (`CategoryMapper.toDomain`: deleted rows and blank names are dropped,
 * an invalid icon becomes null).
 */
import { CategoryId, type Category as DomainCategory } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import * as categories from '@ivy/features/categories/data/categories';

export type { DomainCategory };

function exactOrNull<T>(make: () => T): T | null {
  try {
    return make();
  } catch {
    return null;
  }
}

/** Kotlin `CategoryMapper.toDomain` (null = `Either.Left`). */
export function toDomainCategory(row: categories.Category): DomainCategory | null {
  if (row.isDeleted) return null;
  const name = exactOrNull(() => NotBlankTrimmedString.unsafe(row.name));
  if (name == null) return null;
  return {
    id: CategoryId(row.id),
    name,
    color: ColorInt(row.color),
    icon: row.icon != null ? exactOrNull(() => IconAsset.unsafe(row.icon ?? '')) : null,
    orderNum: row.orderNum,
  };
}

/** Kotlin `CategoryRepository.findAll()`: the valid categories by `orderNum`. */
export async function loadCategories(): Promise<DomainCategory[]> {
  return (await categories.findAll()).flatMap((row) => toDomainCategory(row) ?? []);
}

/** Kotlin `CategoryRepository.findById(id)` */
export async function findCategory(id: string): Promise<DomainCategory | null> {
  const row = await categories.findById(id);
  return row != null ? toDomainCategory(row) : null;
}
