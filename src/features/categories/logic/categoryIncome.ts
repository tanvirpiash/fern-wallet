/**
 * A category's income / expenses (Kotlin `LegacyCategoryIncomeWithAccountFiltersAct`): the given
 * transaction items of the category (null = without a category) from one of the filter accounts (no filter = every
 * account), totalled in the base currency like `itemsIncomeExpense` with the filter accounts; income / expenses
 * without an exchange rate note their currency in `missing`.
 */
import type { MissingRates } from '@fern/core/money/exchange';
import type { Account } from '@fern/features/accounts/data/accounts';
import { itemsIncomeExpense, type IncomeExpenseTransferPair } from '@fern/features/transactions/logic/incomeExpense';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';

export function categoryIncomeWithAccountFilters(
  transactions: readonly TransactionItem[],
  accountFilterList: readonly Account[],
  categoryId: string | null,
  baseCurrency: string,
  missing?: MissingRates,
): Promise<IncomeExpenseTransferPair> {
  const accountFilterSet = new Set(accountFilterList.map((it) => it.id));
  const ofCategory = transactions
    .filter((it) => it.categoryId === categoryId)
    .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId));
  // the categories show income / expenses only: transfers without a rate aren't reported
  return itemsIncomeExpense(ofCategory, accountFilterList, baseCurrency, missing, undefined);
}
