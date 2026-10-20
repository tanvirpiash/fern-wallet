/**
 * What the Home tab shows for a period (Kotlin `HomeViewModel.reload`): settings (theme, name, base currency, buffer),
 * hide balance / hide income, accounts and categories, the period's income / expenses, the wallet balance and the
 * buffer, the period's history with date dividers, upcoming and overdue planned payments, and the customer journey
 * cards. Stats, history and planned payments are the shared legacy domain logic (`*Act`), called through `runLegacy`
 * until the domain pass ports them.
 *
 * NOTE(port): Kotlin's `UpdateAccCacheAct` / `UpdateCategoriesCacheAct` filled `IvyWalletCtx.accountMap/categoryMap`;
 * nothing reads those maps any more, so they aren't filled.
 */
import * as Effect from 'effect/Effect';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Theme } from '@ivy/base/legacy/Theme';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import type { Category } from '@ivy/data/model/Category';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { toBigDecimal } from '@ivy/java/math';
import { toUTCCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { toRange, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { HistoryWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/HistoryWithDateDivsAct';
import { OverdueAct } from '@ivy/wallet/domain/action/viewmodel/home/OverdueAct';
import { UpcomingAct } from '@ivy/wallet/domain/action/viewmodel/home/UpcomingAct';
import { CalcIncomeExpenseAct } from '@ivy/wallet/domain/action/wallet/CalcIncomeExpenseAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import type { ClosedTimeRange } from '@ivy/wallet/domain/pure/data/ClosedTimeRange';
import type { IncomeExpensePair } from '@ivy/wallet/domain/pure/data/IncomeExpensePair';
import { findAll as findAllAccounts } from '@ivy/features/accounts/data/accounts';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { type CustomerJourneyCard, loadCustomerJourneyCards } from './customerJourney';

/** An upcoming / overdue section: its planned payments and totals (positive numbers). */
export interface HomeDueSection {
  readonly trns: readonly Transaction[];
  readonly income: number;
  readonly expenses: number;
}

export interface HomeData {
  readonly theme: Theme;
  readonly name: string;
  readonly baseCurrency: string;
  readonly accounts: readonly LegacyAccount[];
  readonly categories: readonly Category[];
  /** the wallet balance (accounts included in the balance), base currency */
  readonly balance: number;
  /** the period's income / expenses (positive numbers) */
  readonly income: number;
  readonly expenses: number;
  /** the savings goal ("buffer") and balance − buffer */
  readonly buffer: number;
  readonly bufferDiff: number;
  readonly history: readonly TransactionHistoryItem[];
  readonly upcoming: HomeDueSection;
  readonly overdue: HomeDueSection;
  readonly hideBalance: boolean;
  readonly hideIncome: boolean;
  readonly customerJourneyCards: readonly CustomerJourneyCard[];
}

/** The period's UTC range (Kotlin `toRange(period, startDayOfMonth, …).toUTCCloseTimeRange()`). */
export function homeRange(period: TimePeriod, startDayOfMonth: number): Promise<ClosedTimeRange> {
  return runLegacy(
    Effect.gen(function* () {
      const converter = yield* TimeConverter.Tag;
      const provider = yield* TimeProvider.Tag;
      return toUTCCloseTimeRange(toRange(period, startDayOfMonth, converter, provider));
    }),
  );
}

function dueSection(stats: IncomeExpensePair, trns: readonly Transaction[]): HomeDueSection {
  return { trns, income: stats.income.toDouble(), expenses: stats.expense.abs().toDouble() };
}

const toLegacyTransactions = (list: readonly DomainTransaction[]): Promise<Transaction[]> =>
  runLegacy(TransactionMapper.Tag.useSync((mapper) => list.map((it) => toLegacyDomain(mapper.toEntity(it)))));

export async function loadHome(period: TimePeriod, startDayOfMonth: number): Promise<HomeData> {
  const settings = await findSettings();
  const hideBalance = prefs.getBoolean(PrefKey.hideCurrentBalance, false);
  const hideIncome = prefs.getBoolean(PrefKey.hideIncome, false);
  const baseCurrency = settings.currency;
  const range = await homeRange(period, startDayOfMonth);

  // loadAppBaseData
  const accounts = await findAllAccounts();
  const categories = await runLegacy(CategoryRepository.Tag.use((it) => it.findAll()));

  // loadIncomeExpenseBalance
  const incomeExpense = await runLegacy(
    CalcIncomeExpenseAct.Tag.use((act) => act.invoke(CalcIncomeExpenseAct.Input({ baseCurrency, accounts, range }))),
  );
  const balance = await runLegacy(
    CalcWalletBalanceAct.Tag.use((act) => act.invoke(CalcWalletBalanceAct.Input({ baseCurrency }))),
  );

  // loadTrnHistory
  const history = await runLegacy(
    HistoryWithDateDivsAct.Tag.use((act) => act.invoke(HistoryWithDateDivsAct.Input({ range, baseCurrency }))),
  );

  // loadDueTrns
  const upcoming = await runLegacy(
    UpcomingAct.Tag.use((act) => act.invoke(UpcomingAct.Input({ baseCurrency, range }))),
  );
  const overdue = await runLegacy(
    OverdueAct.Tag.use((act) => act.invoke(OverdueAct.Input({ baseCurrency, toRange: range.to }))),
  );

  return {
    theme: settings.theme,
    name: settings.name,
    baseCurrency,
    accounts,
    categories,
    balance: balance.toDouble(),
    income: incomeExpense.income.toDouble(),
    expenses: Math.abs(incomeExpense.expense.toDouble()),
    buffer: settings.bufferAmount,
    // CalcBufferDiffAct
    bufferDiff: balance.minus(toBigDecimal(settings.bufferAmount)).toDouble(),
    history,
    upcoming: dueSection(upcoming.upcoming, await toLegacyTransactions(upcoming.upcomingTrns)),
    overdue: dueSection(overdue.overdue, await toLegacyTransactions(overdue.overdueTrns)),
    hideBalance,
    hideIncome,
    customerJourneyCards: await loadCustomerJourneyCards(),
  };
}
