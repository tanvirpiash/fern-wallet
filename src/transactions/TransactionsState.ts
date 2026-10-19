import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';

/** @Immutable */
export interface TransactionsState {
  readonly period: TimePeriod;
  readonly baseCurrency: string;
  readonly currency: string;
  readonly categories: ImmutableList<Category>;
  readonly accounts: ImmutableList<Account>;
  readonly account: Account | null;
  readonly category: Category | null;
  readonly balance: number;
  readonly balanceBaseCurrency: number | null;
  readonly income: number;
  readonly expenses: number;
  readonly initWithTransactions: boolean;
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly history: ImmutableList<TransactionHistoryItem>;
  readonly upcoming: ImmutableList<Transaction>;
  readonly upcomingExpanded: boolean;
  readonly upcomingIncome: number;
  readonly upcomingExpenses: number;
  readonly overdue: ImmutableList<Transaction>;
  readonly overdueExpanded: boolean;
  readonly overdueIncome: number;
  readonly overdueExpenses: number;
  readonly enableDeletionButton: boolean;
  readonly skipAllModalVisible: boolean;
  readonly deleteModal1Visible: boolean;
  readonly choosePeriodModal: ChoosePeriodModalData | null;
  readonly showAccountColorsInTransactions: boolean;
}

export function TransactionsState(p: TransactionsState): TransactionsState {
  return p;
}
