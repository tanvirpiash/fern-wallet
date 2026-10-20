/**
 * Loads the Budgets screen data (Kotlin `BudgetViewModel.start`): the budgets with what they spent in the current
 * month (start day from the settings, also put in the app context like Kotlin `initStartDayOfMonthInMemory`), the
 * totals, and the categories for the chips. The month's transactions and the currency exchange are the shared legacy
 * Acts (bridged until the domain pass ports them).
 */
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { getAccountId, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import { findAll as findAllAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import { findAll as findAllCategories } from '@ivy/features/categories/data/categories';
import { domainCategories } from '@ivy/features/categories/logic/categoryList';
import { getBaseCurrency } from '@ivy/features/settings/data/settings';
import { toCloseTimeRange, type FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { HistoryTrnsAct } from '@ivy/wallet/domain/action/transaction/HistoryTrnsAct';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { trnCurrency } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';
import { findAll as findAllBudgets, type Budget } from '../data/budgets';
import {
  appBudgetMax,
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
}

export async function loadBudgetsOverview(): Promise<BudgetsOverview> {
  const [categoryRows, accounts, baseCurrency, budgets] = await Promise.all([
    findAllCategories(),
    findAllAccounts(),
    getBaseCurrency(),
    findAllBudgets(),
  ]);
  const startDayOfMonth = prefs.getInt(PrefKey.startDateOfMonth, 1);
  const { timeRange, transactions } = await runLegacy(
    monthTransactions(startDayOfMonth, budgets, accounts, baseCurrency),
  );

  const displayBudgets = budgets.map((budget) => ({
    budget,
    spentAmount: calculateSpentAmount(budget, transactions),
  }));
  const categoryTotal = categoryBudgetsTotal(budgets);
  return {
    baseCurrency,
    timeRange,
    budgets: displayBudgets,
    categories: domainCategories(categoryRows).map((it) => ({
      id: it.id.value,
      name: it.name.value,
      color: it.color.value,
    })),
    categoryBudgetsTotal: categoryTotal,
    appBudgetMax: appBudgetMax(budgets),
    totalRemainingBudget: calculateTotalRemainingBudget(displayBudgets, categoryTotal),
  };
}

/** The month's range and its transactions, expenses exchanged to the base currency (none without budgets). */
function monthTransactions(
  startDayOfMonth: number,
  budgets: readonly Budget[],
  accounts: readonly Account[],
  baseCurrency: string,
) {
  return Effect.gen(function* () {
    const ivyContext = yield* IvyWalletCtx.Tag;
    const timeConverter = yield* TimeConverter.Tag;
    const timeProvider = yield* TimeProvider.Tag;
    const historyTrnsAct = yield* HistoryTrnsAct.Tag;
    const exchangeAct = yield* ExchangeAct.Tag;

    ivyContext.setStartDayOfMonth(startDayOfMonth);
    const timeRange = toRange(TimePeriod.currentMonth(startDayOfMonth), startDayOfMonth, timeConverter, timeProvider);
    if (budgets.length === 0) return { timeRange, transactions: [] as BudgetTransaction[] };

    const transactions: BudgetTransaction[] = [];
    for (const it of yield* historyTrnsAct.invoke(toCloseTimeRange(timeRange))) {
      const baseAmount =
        it._tag === 'Expense'
          ? (Option.getOrNull(
              yield* exchangeAct.invoke(
                ExchangeAct.Input({
                  data: ExchangeData({ baseCurrency, fromCurrency: trnCurrency(it, accounts, baseCurrency) }),
                  amount: getValue(it),
                }),
              ),
            )?.toDouble() ?? null)
          : null;
      transactions.push({
        type: it._tag,
        accountId: getAccountId(it),
        categoryId: it.category?.value ?? null,
        baseAmount,
      });
    }
    return { timeRange, transactions };
  });
}
