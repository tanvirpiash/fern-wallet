/**
 * A category's income / expenses (Kotlin `LegacyCategoryIncomeWithAccountFiltersAct`): the given
 * transaction items of the category (null = without a category) from one of the filter accounts (no filter = every
 * account), totalled in the base currency like `itemsIncomeExpense` with the filter accounts.
 */
import type { Account } from '@ivy/features/accounts/data/accounts';
import { itemsIncomeExpense, type IncomeExpenseTransferPair } from '@ivy/features/transactions/logic/incomeExpense';
import type { TransactionItem } from '@ivy/features/transactions/logic/transactionItem';

export function categoryIncomeWithAccountFilters(
  transactions: readonly TransactionItem[],
  accountFilterList: readonly Account[],
  categoryId: string | null,
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const accountFilterSet = new Set(accountFilterList.map((it) => it.id));
  const ofCategory = transactions
    .filter((it) => it.categoryId === categoryId)
    .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId));
  return itemsIncomeExpense(ofCategory, accountFilterList, baseCurrency);
}
