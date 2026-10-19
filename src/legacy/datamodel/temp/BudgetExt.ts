import type { BudgetEntity } from '@ivy/data/db/entity/BudgetEntity';
import { joinToString } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';
import { Budget } from '@ivy/legacy/datamodel/Budget';

export function toLegacyDomain(self: BudgetEntity): Budget {
  return Budget({
    name: self.name,
    amount: self.amount,
    categoryIdsSerialized: self.categoryIdsSerialized,
    accountIdsSerialized: self.accountIdsSerialized,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    orderId: self.orderId,
    id: self.id,
  });
}

export function serialize(ids: readonly UUID[]): string {
  return joinToString(ids, ',');
}

export function budgetType(categoriesCount: number): string {
  switch (categoriesCount) {
    case 0:
      return 'Total Budget';
    case 1:
      return 'Category Budget';
    default:
      return `Multi-Category (${categoriesCount}) Budget`;
  }
}

export function parseCategoryIds(self: BudgetEntity): UUID[] {
  return parseIdsString(self.categoryIdsSerialized);
}

export function parseAccountIds(self: BudgetEntity): UUID[] {
  return parseIdsString(self.accountIdsSerialized);
}

function parseIdsString(idsString: string | null): UUID[] {
  try {
    if (idsString == null) return [];

    return idsString.split(',').map((it) => UUID.fromString(it));
  } catch (e) {
    console.error(e);
    return [];
  }
}

export function validate(self: BudgetEntity): boolean {
  return self.name.length > 0 && self.amount > 0.0;
}
