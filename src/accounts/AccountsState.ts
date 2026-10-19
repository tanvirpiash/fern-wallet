import type { ImmutableList } from '@ivy/kotlin/collections';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';

/** @Immutable */
export interface AccountsState {
  readonly baseCurrency: string;
  readonly accountsData: ImmutableList<AccountData>;
  readonly totalBalanceWithExcluded: string;
  readonly totalBalanceWithExcludedText: string;
  readonly totalBalanceWithoutExcluded: string;
  readonly totalBalanceWithoutExcludedText: string;
  readonly reorderVisible: boolean;
  readonly compactAccountsModeEnabled: boolean;
  readonly hideTotalBalance: boolean;
}

export function AccountsState(p: AccountsState): AccountsState {
  return p;
}
