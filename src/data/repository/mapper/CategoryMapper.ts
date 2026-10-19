import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { CategoryEntity } from '../../db/entity/CategoryEntity';
import { Category, CategoryId } from '../../model/Category';
import { ColorInt } from '../../model/primitive/ColorInt';
import { IconAsset } from '../../model/primitive/IconAsset';
import { NotBlankTrimmedString } from '../../model/primitive/NotBlankTrimmedString';

export class CategoryMapper {
  static readonly Tag = Context.Service<CategoryMapper>('com.ivy.data.repository.mapper.CategoryMapper');
  static readonly layer: Layer.Layer<CategoryMapper> = injectable(
    CategoryMapper.Tag,
    () => [] as const,
    () => new CategoryMapper(),
  );

  /** `fun CategoryEntity.toDomain(): Either<String, Category>` */
  toDomain(self: CategoryEntity): Result.Result<Category, string> {
    return Result.gen(function* () {
      if (self.isDeleted) return yield* Result.fail('Category is deleted');

      return Category({
        id: CategoryId(self.id),
        name: yield* NotBlankTrimmedString.from(self.name),
        color: ColorInt(self.color),
        icon: self.icon != null ? Result.getOrNull(IconAsset.from(self.icon)) : null,
        orderNum: self.orderNum,
      });
    });
  }

  /** `fun Category.toEntity(): CategoryEntity` */
  toEntity(self: Category): CategoryEntity {
    return CategoryEntity.create({
      name: self.name.value,
      color: self.color.value,
      icon: self.icon?.id ?? null,
      orderNum: self.orderNum,
      isSynced: true,
      id: self.id.value,
    });
  }
}
