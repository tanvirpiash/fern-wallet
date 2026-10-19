import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';

export interface SearchState {
  readonly searchQuery: string;
  readonly transactions: ImmutableList<TransactionHistoryItem>;
  readonly baseCurrency: string;
  readonly accounts: ImmutableList<Account>;
  readonly categories: ImmutableList<Category>;
  readonly shouldShowAccountSpecificColorInTransactions: boolean;
}

export function SearchState(p: SearchState): SearchState {
  return p;
}
