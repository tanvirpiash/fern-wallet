/**
 * What the Home tab shows for a period (Kotlin `HomeViewModel.reload`): settings (theme, name, base currency, buffer),
 * hide balance / hide income, accounts and categories, the period's income / expenses, the wallet balance and the
 * buffer, the period's history with date dividers, upcoming and overdue planned payments, and the customer journey
 * cards. Stats, history and planned payments: `../../accounts/logic/balance`, `transactions/logic/history`,
 * `./dueTransactions`.
 *
 * NOTE(port): Kotlin's `UpdateAccCacheAct` / `UpdateCategoriesCacheAct` filled the context's `accountMap/categoryMap`;
 * nothing read those maps any more, so they're gone.
 */
import { Money } from '@fern/core/money/decimal';
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { toRange, type ClosedTimeRange, type TimePeriod, toClosedRange } from '@fern/core/time/period';
import { findAll as findAllAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { walletBalance, walletIncomeExpense, type AccountBalances } from '@fern/features/accounts/logic/balance';
import { historyWithDateDividers, type HistoryItem } from '@fern/features/transactions/logic/history';
import { transactionItem, type TransactionItem } from '@fern/features/transactions/logic/transactionItem';
import { findAllCategories, type Category } from '@fern/features/categories/logic/categories';
import { findFirst as findSettings, type Theme } from '@fern/features/settings/data/settings';
import { type CustomerJourneyCard, loadCustomerJourneyCards } from './customerJourney';
import { overdueTransactions, upcomingTransactions, type DueTransactions } from './dueTransactions';
import { hasTransactions } from './homeActions';

/** An upcoming / overdue section: its planned payments and totals (positive numbers). */
export interface HomeDueSection {
  readonly trns: readonly TransactionItem[];
  readonly income: number;
  readonly expenses: number;
}

export interface HomeData {
  readonly theme: Theme;
  readonly name: string;
  readonly baseCurrency: string;
  readonly accounts: readonly Account[];
  readonly categories: readonly Category[];
  /** the wallet balance (accounts included in the balance), base currency */
  readonly balance: number;
  /** the period's income / expenses (positive numbers) */
  readonly income: number;
  readonly expenses: number;
  /** the savings goal ("buffer") and balance − buffer */
  readonly buffer: number;
  readonly bufferDiff: number;
  readonly history: readonly HistoryItem[];
  readonly upcoming: HomeDueSection;
  readonly overdue: HomeDueSection;
  readonly hideBalance: boolean;
  readonly hideIncome: boolean;
  readonly customerJourneyCards: readonly CustomerJourneyCard[];
  /** currencies left out of the balance / income / expenses / day totals (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
  /** any (not deleted) transaction, planned ones included: a balance tap opens the Balance screen, else Accounts */
  readonly hasTransactions: boolean;
}

/** The period's UTC range (Kotlin `toRange(period, startDayOfMonth, …).toUTCCloseTimeRange()`). */
export function homeRange(period: TimePeriod, startDayOfMonth: number): ClosedTimeRange {
  return toClosedRange(toRange(period, startDayOfMonth));
}

function dueSection(due: DueTransactions): HomeDueSection {
  return {
    trns: due.trns.map((it) => transactionItem(it)),
    income: due.income.toNumber(),
    expenses: due.expense.abs().toNumber(),
  };
}

export async function loadHome(
  period: TimePeriod,
  startDayOfMonth: number,
  balances?: AccountBalances,
): Promise<HomeData> {
  const hideBalance = prefs.getBoolean(PrefKey.hideCurrentBalance, false);
  const hideIncome = prefs.getBoolean(PrefKey.hideIncome, false);
  const range = homeRange(period, startDayOfMonth);
  // loadAppBaseData
  const [settings, accounts, categories] = await Promise.all([findSettings(), findAllAccounts(), findAllCategories()]);
  const baseCurrency = settings.currency;

  // amounts without an exchange rate are left out of every total (the set is only added to: the order doesn't matter)
  const missing: MissingRates = new Set();

  // independent reads at once: the database works on the next one while JS processes the last one
  const [incomeExpense, balance, history, upcoming, overdue, customerJourneyCards, anyTransactions] = await Promise.all(
    [
      // loadIncomeExpenseBalance
      walletIncomeExpense(accounts, baseCurrency, range, missing),
      walletBalance({ baseCurrency, missing, balances }),
      // loadTrnHistory
      historyWithDateDividers(range, baseCurrency, missing),
      // loadDueTrns
      upcomingTransactions(range, baseCurrency, missing),
      overdueTransactions(range.to, baseCurrency, missing),
      loadCustomerJourneyCards(),
      hasTransactions(),
    ],
  );

  return {
    theme: settings.theme,
    name: settings.name,
    baseCurrency,
    accounts,
    categories,
    balance: balance.toNumber(),
    income: incomeExpense.income.toNumber(),
    expenses: Math.abs(incomeExpense.expense.toNumber()),
    buffer: settings.bufferAmount,
    // CalcBufferDiffAct
    bufferDiff: balance.minus(Money.of(settings.bufferAmount)).toNumber(),
    history,
    upcoming: dueSection(upcoming),
    overdue: dueSection(overdue),
    hideBalance,
    hideIncome,
    customerJourneyCards,
    missingCurrencies: missingCurrencies(missing),
    hasTransactions: anyTransactions,
  };
}
