import type { TransactionType } from '@ivy/base/model/TransactionType';
import { PlannedPaymentRuleEntity } from '@ivy/data/db/entity/PlannedPaymentRuleEntity';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface PlannedPaymentRule {
  readonly startDate: Instant | null;
  readonly intervalN: number | null;
  readonly intervalType: IntervalType | null;
  readonly oneTime: boolean;

  readonly type: TransactionType;
  readonly accountId: UUID;
  readonly amount: number;
  readonly categoryId: UUID | null;
  readonly title: string | null;
  readonly description: string | null;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly id: UUID;
}

type PlannedPaymentRuleDefaults = 'amount' | 'categoryId' | 'title' | 'description' | 'isSynced' | 'isDeleted' | 'id';

/** @deprecated Legacy data model. Will be deleted */
export function PlannedPaymentRule(
  p: Omit<PlannedPaymentRule, PlannedPaymentRuleDefaults> &
    Partial<Pick<PlannedPaymentRule, PlannedPaymentRuleDefaults>>,
): PlannedPaymentRule {
  return {
    amount: 0.0,
    categoryId: null,
    title: null,
    description: null,
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: PlannedPaymentRule): PlannedPaymentRuleEntity {
  return PlannedPaymentRuleEntity.create({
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
