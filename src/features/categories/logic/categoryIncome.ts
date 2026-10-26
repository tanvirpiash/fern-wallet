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

/**
 * Each category's income / expenses among `transactions` (of the filter accounts, when there are any): the
 * transactions are grouped by category once (in order), not filtered again for every category.
 */
export function categoriesIncomeWithAccountFilters(
  transactions: readonly TransactionItem[],
  accountFilterList: readonly Account[],
  baseCurrency: string,
  missing?: MissingRates,
): (categoryId: string | null) => Promise<IncomeExpenseTransferPair> {
  const accountFilterSet = new Set(accountFilterList.map((it) => it.id));
  const byCategory = new Map<string | null, TransactionItem[]>();
  for (const it of transactions) {
    if (accountFilterSet.size !== 0 && !accountFilterSet.has(it.accountId)) continue;
    const group = byCategory.get(it.categoryId);
    if (group == null) byCategory.set(it.categoryId, [it]);
    else group.push(it);
  }
  // the categories show income / expenses only: transfers without a rate aren't reported
  return (categoryId) =>
    itemsIncomeExpense(byCategory.get(categoryId) ?? [], accountFilterList, baseCurrency, missing, undefined);
}
