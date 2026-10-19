import type { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import type { ColorInt } from './primitive/ColorInt';
import type { IconAsset } from './primitive/IconAsset';
import type { NotBlankTrimmedString } from './primitive/NotBlankTrimmedString';
import type { Reorderable } from './Reorderable';
import type { Identifiable } from './sync/Identifiable';
import type { UniqueId } from './sync/UniqueId';

export interface CategoryId extends UniqueId {
  readonly value: UUID;
}

export const CategoryId = valueClass<CategoryId, UUID>('CategoryId', 'value');

export interface Category extends Identifiable<CategoryId>, Reorderable {
  readonly id: CategoryId;
  readonly name: NotBlankTrimmedString;
  readonly color: ColorInt;
  readonly icon: IconAsset | null;
  readonly orderNum: number;
}

export function Category(p: Category): Category {
  return p;
}
