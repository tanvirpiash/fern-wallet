/**
 * A budget's category/account filters (Kotlin `Budget.parseCategoryIds` / `parseAccountIds` / `Budget.serialize`):
 * comma-separated UUIDs. A budget without categories is the app ("total") budget.
 */
import { t } from '@fern/core/i18n';
import type { Budget } from '../data/budgets';

const UUID_RE = /^[0-9a-fA-F]{1,8}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,12}$/;

/** `UUID.fromString(id).toString()`: zero-padded, lower-case; null when invalid. */
function normalizeUuid(id: string): string | null {
  if (!UUID_RE.test(id)) return null;
  const [a, b, c, d, e] = id.split('-') as [string, string, string, string, string];
  return [a.padStart(8, '0'), b.padStart(4, '0'), c.padStart(4, '0'), d.padStart(4, '0'), e.padStart(12, '0')]
    .join('-')
    .toLowerCase();
}

/** The ids; empty when null or when any id is invalid (Kotlin catches the parse exception). */
export function parseIds(idsString: string | null): string[] {
  if (idsString == null) return [];
  const ids = idsString.split(',').map(normalizeUuid);
  return ids.every((it) => it != null) ? ids : [];
}

export function serializeIds(ids: readonly string[]): string {
  return ids.join(',');
}

export function parseCategoryIds(budget: Budget): string[] {
  return parseIds(budget.categoryIdsSerialized);
}

export function parseAccountIds(budget: Budget): string[] {
  return parseIds(budget.accountIdsSerialized);
}

/** A category budget (`categoryIdsSerialized` not blank) — otherwise it's an app budget. */
export function isCategoryBudget(budget: Budget): boolean {
  return budget.categoryIdsSerialized != null && budget.categoryIdsSerialized.trim().length > 0;
}

/** "Total budget" / "Category budget" / "N categories budget" (Kotlin `determineBudgetType`). */
export function determineBudgetType(categoriesCount: number): string {
  switch (categoriesCount) {
    case 0:
      return t('total_budget');
    case 1:
      return t('category_budget');
    default:
      return t('multi_category_budget', categoriesCount.toString());
  }
}
