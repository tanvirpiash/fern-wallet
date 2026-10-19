import type { CategoryEntity } from '@ivy/data/db/entity/CategoryEntity';
import { Category } from '@ivy/legacy/datamodel/Category';

export function toLegacyDomain(self: CategoryEntity): Category {
  return Category({
    name: self.name,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}
