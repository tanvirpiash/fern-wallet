import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Category } from '@ivy/data/model/Category';
import type { Tag } from '@ivy/data/model/Tag';
import { type ImmutableList, persistentListOf } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { ReportFilter } from './ReportFilter';

// @Suppress("DataClassDefaultValues")
export interface ReportScreenState {
  readonly baseCurrency: string;
  readonly balance: number;
  readonly income: number;
  readonly expenses: number;
  readonly upcomingIncome: number;
  readonly upcomingExpenses: number;
  readonly overdueIncome: number;
  readonly overdueExpenses: number;
  readonly history: ImmutableList<TransactionHistoryItem>;
  readonly upcomingTransactions: ImmutableList<Transaction>;
  readonly overdueTransactions: ImmutableList<Transaction>;
  readonly categories: ImmutableList<Category>;
  readonly accounts: ImmutableList<Account>;
  readonly upcomingExpanded: boolean;
  readonly overdueExpanded: boolean;
  readonly filter: ReportFilter | null;
  readonly loading: boolean;
  readonly accountIdFilters: ImmutableList<UUID>;
  readonly transactions: ImmutableList<Transaction>;
  readonly filterOverlayVisible: boolean;
  readonly showTransfersAsIncExpCheckbox: boolean;
  readonly treatTransfersAsIncExp: boolean;
  readonly allTags: ImmutableList<Tag>;
  readonly showAccountColorsInTransactions: boolean;
}

export function ReportScreenState(p: Partial<ReportScreenState> = {}): ReportScreenState {
  return {
    baseCurrency: '',
    balance: 0.0,
    income: 0.0,
    expenses: 0.0,
    upcomingIncome: 0.0,
    upcomingExpenses: 0.0,
    overdueIncome: 0.0,
    overdueExpenses: 0.0,
    history: persistentListOf(),
    upcomingTransactions: persistentListOf(),
    overdueTransactions: persistentListOf(),
    categories: persistentListOf(),
    accounts: persistentListOf(),
    upcomingExpanded: false,
    overdueExpanded: false,
    filter: null,
    loading: false,
    accountIdFilters: persistentListOf(),
    transactions: persistentListOf(),
    filterOverlayVisible: false,
    showTransfersAsIncExpCheckbox: false,
    treatTransfersAsIncExp: false,
    allTags: persistentListOf(),
    showAccountColorsInTransactions: false,
    ...p,
  };
}
