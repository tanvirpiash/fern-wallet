import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';

/** @Immutable */
export interface PlannedPaymentsScreenState {
  readonly currency: string;
  readonly categories: ImmutableList<Category>;
  readonly accounts: ImmutableList<Account>;
  readonly oneTimePlannedPayment: ImmutableList<PlannedPaymentRule>;
  readonly oneTimeIncome: number;
  readonly oneTimeExpenses: number;
  readonly recurringPlannedPayment: ImmutableList<PlannedPaymentRule>;
  readonly recurringIncome: number;
  readonly recurringExpenses: number;
  readonly isOneTimePaymentsExpanded: boolean;
  readonly isRecurringPaymentsExpanded: boolean;
}

export function PlannedPaymentsScreenState(p: PlannedPaymentsScreenState): PlannedPaymentsScreenState {
  return p;
}
