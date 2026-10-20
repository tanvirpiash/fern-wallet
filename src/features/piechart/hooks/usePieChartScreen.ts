/**
 * Pie chart screen state (Kotlin `PieChartStatisticViewModel`): the chart of the selected period (or of the
 * report's transactions), month navigation and the period picker, and the highlighted category.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Category } from '@ivy/data/model/Category';
import { useLegacyValue } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { ACCOUNTS_TABLE } from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { useLegacyAccounts } from '@ivy/features/reports/hooks/useReportScreen';
import { periodRange } from '@ivy/features/reports/logic/legacy';
import { findFirst, SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@ivy/features/transactions/data/transactions';
import { UUID } from '@ivy/kotlin/UUID';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import type { PieChartStatisticScreen } from '@ivy/navigation/Screens';
import { type CategoryAmount, loadPieChart } from '../logic/pieChart';

/** Highlighted category first, otherwise by amount (Kotlin `onCategoryClicked` re-sorting). */
function ordered(amounts: readonly CategoryAmount[], selected: Category | null): readonly CategoryAmount[] {
  const byAmount = [...amounts].sort((a, b) => b.amount - a.amount);
  if (selected == null) return byAmount;
  const isSelected = (it: CategoryAmount) => it.category?.id.value === selected.id.value;
  return [...byAmount.filter(isSelected), ...byAmount.filter((it) => !isSelected(it))];
}

export function usePieChartScreen(screen: PieChartStatisticScreen) {
  const ivyContext = ivyWalletCtx();
  const startDayOfMonth = useLegacyValue(() => ivyContext.startDayOfMonth);
  // per screen: the report's transactions travel in the screen, not in the query key
  const [screenKey] = useState(() => UUID.randomUUID());
  const [period, setPeriod] = useState<TimePeriod>(() => ivyContext.selectedPeriod);
  const [selected, setSelected] = useState<Category | null>(null);
  const [periodModal, setPeriodModal] = useState<TimePeriod | null>(null);

  const baseCurrency = useQuery({
    queryKey: ['pieChart', 'baseCurrency'],
    meta: { tables: [SETTINGS_TABLE] },
    queryFn: async () => (await findFirst()).currency,
  }).data;
  const accounts = useLegacyAccounts();

  const accountIdFilterList = screen.accountList;
  const chart = useQuery({
    queryKey: ['pieChart', screenKey, period, startDayOfMonth, baseCurrency],
    enabled: baseCurrency != null,
    meta: {
      tables: [TRANSACTIONS_TABLE, ACCOUNTS_TABLE, CATEGORIES_TABLE, EXCHANGE_RATES_TABLE],
      settings: true,
    },
    queryFn: async () => {
      const treatTransferAsIncExp =
        prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false) &&
        accountIdFilterList.length !== 0 &&
        screen.treatTransfersAsIncomeExpense;
      const result = await loadPieChart({
        baseCurrency: baseCurrency!,
        range: await periodRange(period, startDayOfMonth),
        type: screen.type,
        accountIdFilterList,
        treatTransferAsIncExp,
        existingTransactions: screen.transactions,
        showAccountTransfersCategory: accountIdFilterList.length !== 0,
      });
      return { ...result, period };
    },
    structuralSharing: false,
    placeholderData: keepPreviousData,
  }).data;

  // Kotlin shows the period of the loaded chart (it changes when the new chart is there)
  const shownPeriod = chart?.period ?? period;

  /** Kotlin `load(period)`: a new chart drops the highlight. */
  const load = (next: TimePeriod) => {
    setSelected(null);
    setPeriod(next);
  };
  const moveMonth = (increment: number) => {
    const month = shownPeriod.month;
    const year = shownPeriod.year ?? dateNowUTC().year();
    // updates the app's selected period too (Kotlin `incrementMonthPeriod`)
    if (month != null) load(incrementMonthPeriod(month, ivyContext, increment, year));
  };

  return {
    transactionType: screen.type,
    period: shownPeriod,
    startDayOfMonth,
    /** '' until loaded */
    baseCurrency: baseCurrency ?? '',
    loading: baseCurrency == null || chart == null,
    totalAmount: chart?.totalAmount ?? 0,
    categoryAmounts: ordered(chart?.categoryAmounts ?? [], selected),
    selectedCategory: selected,
    accountIdFilterList,
    /** charting the report's transactions: no period navigation, no "add" */
    showCloseButtonOnly: screen.transactions.length !== 0,
    /** every account (for the transaction rows) */
    accounts: accounts ?? [],
    /** the period picker's period, null = closed */
    periodModal,
    showPeriodModal: setPeriodModal,
    nextMonth: () => moveMonth(1),
    previousMonth: () => moveMonth(-1),
    setPeriod: (next: TimePeriod) => {
      ivyContext.updateSelectedPeriodInMemory(next);
      load(next);
    },
    /** Kotlin `onCategoryClicked`: toggles the highlight (null = Unspecified clears it). */
    clickCategory: (category: Category | null) =>
      setSelected((current) => (category == null || category.id.value === current?.id.value ? null : category)),
  };
}
