/**
 * Loads the Categories screen data (Kotlin `CategoriesViewModel.initialise` + `loadCategories`): every category with
 * its income/expenses in the current month (start day from the app context), over all accounts, in the base currency.
 * The month's transactions are `transactionsOfAccounts`, the stats `categoryIncomeWithAccountFilters`.
 */
import { useAppContext } from '@ivy/core/appContext';
import { findAll as findAllAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import { currentMonthPeriod, toRange } from '@ivy/core/time/period';
import { transactionsOfAccounts } from '@ivy/features/transactions/logic/history';
import { findAll as findAllCategories, type Category } from '../data/categories';
import { validCategories } from './categories';
import { categoryIncomeWithAccountFilters } from './categoryIncome';
import type { CategoryData } from './categoryList';

export interface CategoriesWithStats {
  readonly baseCurrency: string;
  /** in `orderNum` order */
  readonly categories: readonly CategoryData[];
}

export async function loadCategoriesWithStats(): Promise<CategoriesWithStats> {
  const [rows, accounts, baseCurrency] = await Promise.all([findAllCategories(), findAllAccounts(), getBaseCurrency()]);
  const categories = await monthlyStats(validCategories(rows), accounts, baseCurrency);
  return { baseCurrency, categories };
}

async function monthlyStats(
  categories: readonly Category[],
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<CategoryData[]> {
  const startDayOfMonth = useAppContext.getState().startDayOfMonth;
  // this must be monthly
  const range = toRange(currentMonthPeriod(startDayOfMonth), startDayOfMonth);
  const transactions = await transactionsOfAccounts(range, new Set(accounts.map((it) => it.id)));

  return Promise.all(
    categories.map(async (category): Promise<CategoryData> => {
      const { income, expense } = await categoryIncomeWithAccountFilters(
        transactions,
        accounts,
        category.id,
        baseCurrency,
      );
      return {
        category,
        monthlyBalance: income.minus(expense).toNumber(),
        monthlyIncome: income.toNumber(),
        monthlyExpenses: expense.toNumber(),
      };
    }),
  );
}
