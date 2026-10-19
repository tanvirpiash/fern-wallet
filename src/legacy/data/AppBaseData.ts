import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';

/** @Immutable */
export interface AppBaseData {
  readonly baseCurrency: string;
  readonly accounts: ImmutableList<Account>;
  readonly categories: ImmutableList<Category>;
}

export function AppBaseData(p: AppBaseData): AppBaseData {
  return p;
}
