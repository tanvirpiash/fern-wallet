import type { PlannedPaymentRuleEntity } from '@ivy/data/db/entity/PlannedPaymentRuleEntity';
import { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';

export function toLegacyDomain(self: PlannedPaymentRuleEntity): PlannedPaymentRule {
  return PlannedPaymentRule({
    startDate: self.startDate,
    intervalN: self.intervalN,
    intervalType: self.intervalType,
    oneTime: self.oneTime,
    type: self.type,
    accountId: self.accountId,
    amount: self.amount,
    categoryId: self.categoryId,
    title: self.title,
    description: self.description,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}
