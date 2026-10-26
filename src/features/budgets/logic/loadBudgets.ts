/**
 * Loads the Budgets screen data (Kotlin `BudgetViewModel.start`): the budgets with what they spent in the current
 * month (start day from the settings, also put in the app context like Kotlin `initStartDayOfMonthInMemory`), the
 * totals, and the categories for the chips. The month's transactions are the repository's (`findTransactionsBetween`),
 * the expenses converted to the base currency (`exchange`).
 */
import { setStartDayOfMonth } from '@fern/core/appContext';
import { exchange, recordMissingRate, newRateCache } from '@fern/core/money/exchange';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { findAll as findAllAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { findAll as findAllCategories } from '@fern/features/categories/data/categories';
import { validCategories } from '@fern/features/categories/logic/categories';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import { currentMonthPeriod, toRange, toClosedRange, type FromToTimeRange } from '@fern/core/time/period';
import { trnCurrency, trnValue } from '@fern/features/transactions/logic/incomeExpense';
import { findTransactionsBetween, TransactionType } from '@fern/features/transactions/logic/transactionRules';
import { findAll as findAllBudgets, type Budget } from '../data/budgets';
import {
  appBudgetMax,
  budgetsMissingCurrencies,
  calculateSpentAmount,
  calculateTotalRemainingBudget,
  categoryBudgetsTotal,
  type BudgetTransaction,
  type DisplayBudget,
} from './budgetTotals';

/** A category as the budgets show it (chips, the edit sheet). */
export interface BudgetCategory {
  readonly id: string;
  /** trimmed */
  readonly name: string;
  readonly color: number;
}

export interface BudgetsOverview {
  readonly baseCurrency: string;
  /** the current month */
  readonly timeRange: FromToTimeRange;
  /** in `orderId` order */
  readonly budgets: readonly DisplayBudget[];
  /** the listed categories (for the budgets' chips and the edit sheet), in `orderNum` order */
  readonly categories: readonly BudgetCategory[];
  readonly categoryBudgetsTotal: number;
  readonly appBudgetMax: number;
  readonly totalRemainingBudget: number;
  /** currencies of expenses left out of the spent amounts (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

export async function loadBudgetsOverview(): Promise<BudgetsOverview> {
  const [categoryRows, accounts, baseCurrency, budgets] = await Promise.all([
    findAllCategories(),
    findAllAccounts(),
    getBaseCurrency(),
    findAllBudgets(),
  ]);
  const startDayOfMonth = prefs.getInt(PrefKey.startDateOfMonth, 1);
  const { timeRange, transactions } = await monthTransactions(startDayOfMonth, budgets, accounts, baseCurrency);

  const displayBudgets = budgets.map((budget) => ({
    budget,
    spentAmount: calculateSpentAmount(budget, transactions),
  }));
  const categoryTotal = categoryBudgetsTotal(budgets);
  return {
    baseCurrency,
    timeRange,
    budgets: displayBudgets,
    categories: validCategories(categoryRows).map((it) => ({ id: it.id, name: it.name, color: it.color })),
    categoryBudgetsTotal: categoryTotal,
    appBudgetMax: appBudgetMax(budgets),
    totalRemainingBudget: calculateTotalRemainingBudget(displayBudgets, categoryTotal),
    missingCurrencies: budgetsMissingCurrencies(budgets, transactions),
  };
}

/** The month's range and its transactions, expenses exchanged to the base currency (none without budgets). */
async function monthTransactions(
  startDayOfMonth: number,
  budgets: readonly Budget[],
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<{ timeRange: FromToTimeRange; transactions: BudgetTransaction[] }> {
  setStartDayOfMonth(startDayOfMonth);
  const timeRange = toRange(currentMonthPeriod(startDayOfMonth), startDayOfMonth);
  if (budgets.length === 0) return { timeRange, transactions: [] };

  const { from, to } = toClosedRange(timeRange);
  const transactions: BudgetTransaction[] = [];
  const rates = newRateCache();
  for (const it of await findTransactionsBetween(from, to)) {
    let baseAmount: number | null = null;
    let missingRateCurrency: string | null = null;
    if (it.type === TransactionType.EXPENSE) {
      const data = { baseCurrency, fromCurrency: trnCurrency(it.accountId, accounts, baseCurrency) };
      const exchanged = await exchange(data, trnValue(it), rates);
      if (exchanged == null) {
        // an expense without an exchange rate is left out of the spent amounts
        const missing = new Set<string>();
        await recordMissingRate(missing, data, trnValue(it), rates);
        missingRateCurrency = [...missing][0] ?? null;
      }
      baseAmount = exchanged?.toNumber() ?? null;
    }
    transactions.push({
      type: TYPE_TAG[it.type],
      accountId: it.accountId,
      categoryId: it.categoryId,
      baseAmount,
      missingRateCurrency,
    });
  }
  return { timeRange, transactions };
}

/** the domain transaction kind (`BudgetTransaction.type`) of a row type */
const TYPE_TAG = {
  [TransactionType.INCOME]: 'Income',
  [TransactionType.EXPENSE]: 'Expense',
  [TransactionType.TRANSFER]: 'Transfer',
} as const;
