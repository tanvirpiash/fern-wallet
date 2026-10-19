import { CategoryEntity } from '@ivy/data/db/entity/CategoryEntity';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Category {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Category(
  p: Pick<Category, 'name' | 'color'> & Partial<Omit<Category, 'name' | 'color'>>,
): Category {
  return {
    icon: null,
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: Category): CategoryEntity {
  return CategoryEntity.create({
    name: self.name,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}
