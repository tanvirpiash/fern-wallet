import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { UUID } from '@ivy/kotlin/UUID';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import type { CreateCategoryData } from './model/CreateCategoryData';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';

export class CategoryCreator {
  static readonly Tag = Context.Service<CategoryCreator>('com.ivy.wallet.domain.deprecated.logic.CategoryCreator');
  static readonly layer: Layer.Layer<CategoryCreator> = injectable(
    CategoryCreator.Tag,
    () => [CategoryRepository] as const,
    (categoryRepository) => new CategoryCreator(categoryRepository),
  );

  constructor(private readonly categoryRepository: CategoryRepository) {}

  createCategory(
    data: CreateCategoryData,
    onRefreshUI: (category: Category) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const name = data.name;
      if (isBlank(name)) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          const createdCategory: Category | null = Result.getOrNull(
            yield* Effect.result(
              Effect.gen({ self: this }, function* () {
                return Category({
                  name: yield* Effect.fromResult(NotBlankTrimmedString.from(name.trim())),
                  color: ColorInt(data.color.toArgb()),
                  icon: data.icon != null ? Result.getOrNull(IconAsset.from(data.icon)) : null,
                  orderNum: nextOrderNum(yield* this.categoryRepository.findMaxOrderNum()),
                  id: CategoryId(UUID.randomUUID()),
                });
              }),
            ),
          );

          if (createdCategory != null) {
            yield* this.categoryRepository.save(createdCategory);
          }
          const newCategory = createdCategory;
          // }

          if (newCategory != null) yield* onRefreshUI(newCategory);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }

  editCategory(
    updatedCategory: Category,
    onRefreshUI: (category: Category) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (isBlank(updatedCategory.name.value)) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.categoryRepository.save(updatedCategory);
          // }

          yield* onRefreshUI(updatedCategory);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }
}
