/**
 * Categories screen writes (Kotlin `CategoriesViewModel.createCategory` / `reorder`). Category writes go through the
 * legacy `CategoryCreator` / `CategoryRepository` (bridged) so the repository's in-memory cache, which the
 * not-yet-migrated screens read, stays in sync. Both write the `categories` table, so the screen's query refetches.
 */
import * as Effect from 'effect/Effect';
import { runLegacy } from '@ivy/core/legacy';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { sortCategories, type CategoryData } from './categoryList';
import { saveSortOrder, SortOrder } from './sortOrder';

export type { CreateCategoryData };

/** Creates the category (ignored when the name is blank). */
export function createCategory(data: CreateCategoryData): Promise<void> {
  return runLegacy(
    Effect.gen(function* () {
      const categoryCreator = yield* CategoryCreator.Tag;
      yield* categoryCreator.createCategory(data, () => Effect.void);
    }),
  );
}

/**
 * Applies `sortOrder` to `newOrder` (the shown — possibly search-filtered — list) and remembers the order. `DEFAULT`
 * also stores the list's positions as the categories' order numbers (only the given categories are renumbered).
 * Returns the sorted list.
 */
export async function reorderCategories(
  newOrder: readonly CategoryData[],
  sortOrder: SortOrder = SortOrder.DEFAULT,
): Promise<CategoryData[]> {
  const sortedList = sortCategories(newOrder, sortOrder);
  if (sortOrder.name === 'DEFAULT') {
    await runLegacy(
      Effect.gen(function* () {
        const categoryRepository = yield* CategoryRepository.Tag;
        for (const [index, categoryData] of sortedList.entries()) {
          yield* categoryRepository.save({ ...categoryData.category, orderNum: index });
        }
      }),
    );
  }
  saveSortOrder(sortOrder);
  return sortedList;
}
