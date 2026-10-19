import type { Category } from '@ivy/data/model/Category';
import { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Budget } from '@ivy/legacy/datamodel/Budget';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface BudgetModalData {
  readonly budget: Budget | null;

  readonly baseCurrency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly Account[];

  readonly id: UUID;
  readonly autoFocusKeyboard: boolean;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function BudgetModalData(
  p: Omit<BudgetModalData, 'id' | 'autoFocusKeyboard'> & { id?: UUID; autoFocusKeyboard?: boolean },
): BudgetModalData {
  return { id: UUID.randomUUID(), autoFocusKeyboard: true, ...p };
}

// UI: BudgetModal — fresh design later
// (Kotlin: `onCreate(CreateBudgetData(name = text.trim(), amount, categoryIdsSerialized = Budget.serialize(categoryIds),
//  accountIdsSerialized = Budget.serialize(accountIds)))` for a new budget, `onEdit(initialBudget.copy(…same fields…))`
//  when editing, `onDelete(initialBudget)` from the delete confirmation; save enabled when name is not blank and amount > 0.)

// UI: CategoriesRow — fresh design later

// @Preview Preview_create omitted
// @Preview Preview_edit omitted
