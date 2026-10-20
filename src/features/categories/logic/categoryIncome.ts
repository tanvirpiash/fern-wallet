/**
 * A category's income / expenses (Kotlin `LegacyCategoryIncomeWithAccountFiltersAct`): the given legacy
 * `Transaction`s of the category (null = without a category) from one of the filter accounts (no filter = every
 * account), totalled in the base currency like `legacyCalcTrnsIncomeExpense` with the filter accounts.
 */
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Account } from '@ivy/features/accounts/data/accounts';
import {
  legacyCalcTrnsIncomeExpense,
  type IncomeExpenseTransferPair,
} from '@ivy/features/transactions/logic/incomeExpense';

export function categoryIncomeWithAccountFilters(
  transactions: readonly LegacyTransaction[],
  accountFilterList: readonly Account[],
  categoryId: string | null,
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const accountFilterSet = new Set(accountFilterList.map((it) => it.id));
  const ofCategory = transactions
    .filter((it) => it.categoryId === categoryId)
    .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId));
  return legacyCalcTrnsIncomeExpense(ofCategory, accountFilterList, baseCurrency);
}
