import type { Category } from '@ivy/data/model/Category';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import type { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';

// @Immutable
export interface OnboardingDetailState {
  readonly currency: IvyCurrency;
  readonly accounts: ImmutableList<AccountBalance>;
  readonly accountSuggestions: ImmutableList<CreateAccountData>;
  readonly categories: ImmutableList<Category>;
  readonly categorySuggestions: ImmutableList<CreateCategoryData>;
}

export function OnboardingDetailState(p: OnboardingDetailState): OnboardingDetailState {
  return p;
}
