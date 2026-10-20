import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import * as categories from '@ivy/features/categories/logic/categories';
import type { Category } from '../model/Category';
import { fromDomainCategory, toDomainCategory } from './tableModels';

/**
 * @Singleton
 *
 * NOTE(port): domain pass D2a — thin adapter over `@ivy/features/categories/logic/categories` (where the
 * `CategoryMapper` rules live) with the methods the legacy Acts/Logic still call; goes with D2b/D3. No in-memory
 * cache any more (`findMaxOrderNum` = the table maximum).
 */
export class CategoryRepository {
  static readonly Tag = Context.Service<CategoryRepository>('com.ivy.data.repository.CategoryRepository');
  static readonly layer: Layer.Layer<CategoryRepository> = injectable(
    CategoryRepository.Tag,
    () => [] as const,
    () => new CategoryRepository(),
  );

  findAll(): Effect.Effect<readonly Category[]> {
    return Effect.promise(async () => (await categories.findAllCategories()).map(toDomainCategory));
  }

  findMaxOrderNum(): Effect.Effect<number> {
    return Effect.promise(() => categories.findMaxCategoryOrderNum());
  }

  save(value: Category): Effect.Effect<void> {
    return Effect.promise(() => categories.saveCategory(fromDomainCategory(value)));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.promise(() => categories.deleteAllCategories());
  }
}
