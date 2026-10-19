import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { BudgetModalData } from './BudgetModal';
import type { DisplayBudget } from './model/DisplayBudget';

/** @Immutable */
export interface BudgetScreenState {
  readonly baseCurrency: string;
  readonly budgets: ImmutableList<DisplayBudget>;
  readonly categories: ImmutableList<Category>;
  readonly accounts: ImmutableList<Account>;
  readonly categoryBudgetsTotal: number;
  readonly appBudgetMax: number;
  readonly totalRemainingBudgetText: string | null;
  readonly timeRange: FromToTimeRange | null;
  readonly reorderModalVisible: boolean;
  readonly budgetModalData: BudgetModalData | null;
}

export function BudgetScreenState(p: BudgetScreenState): BudgetScreenState {
  return p;
}
