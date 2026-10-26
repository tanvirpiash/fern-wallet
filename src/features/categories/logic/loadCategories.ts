/**
 * Loads the Categories screen data (Kotlin `CategoriesViewModel.initialise` + `loadCategories`): every category with
 * its income/expenses in the current month (start day from the app context), over all accounts, in the base currency.
 * The month's transactions are `transactionsOfAccounts`, the stats `categoryIncomeWithAccountFilters`.
 */
import { useAppContext } from '@fern/core/appContext';
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import { findAll as findAllAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import { currentMonthPeriod, toRange } from '@fern/core/time/period';
import { transactionsOfAccounts } from '@fern/features/transactions/logic/history';
import { findAll as findAllCategories, type Category } from '../data/categories';
import { validCategories } from './categories';
import { categoryIncomeWithAccountFilters } from './categoryIncome';
import type { CategoryData } from './categoryList';

export interface CategoriesWithStats {
  readonly baseCurrency: string;
  /** in `orderNum` order */
  readonly categories: readonly CategoryData[];
  /** currencies left out of the categories' numbers (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

export async function loadCategoriesWithStats(): Promise<CategoriesWithStats> {
  const [rows, accounts, baseCurrency] = await Promise.all([findAllCategories(), findAllAccounts(), getBaseCurrency()]);
  const missing: MissingRates = new Set();
  const categories = await monthlyStats(validCategories(rows), accounts, baseCurrency, missing);
  return { baseCurrency, categories, missingCurrencies: missingCurrencies(missing) };
}

async function monthlyStats(
  categories: readonly Category[],
  accounts: readonly Account[],
  baseCurrency: string,
  missing: MissingRates,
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
        missing,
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
