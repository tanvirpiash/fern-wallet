import type { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { Account } from '@ivy/legacy/datamodel/Account';

export function toLegacyDomain(self: AccountEntity): Account {
  return Account({
    name: self.name,
    currency: self.currency,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    includeInBalance: self.includeInBalance,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}
