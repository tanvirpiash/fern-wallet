/**
 * Pie chart screen state (Kotlin `PieChartStatisticViewModel`): the chart of the selected period (or of the
 * report's transactions), month navigation and the period picker, and the highlighted category.
 */
import * as Crypto from 'expo-crypto';
import { keepPreviousData } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { useState } from 'react';
import type { Category } from '@fern/features/categories/data/categories';
import { setSelectedPeriod, stepSelectedMonth, useAppContext } from '@fern/core/appContext';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { useAllAccounts } from '@fern/features/reports/hooks/useReportScreen';
import { findFirst, SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { toRange, type TimePeriod } from '@fern/core/time/period';
import type { PieChartStatisticScreen } from '@fern/navigation/Screens';
import { type CategoryAmount, loadPieChart } from '../logic/pieChart';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const PIE_CHART_SETTINGS: readonly string[] = [];

/** Highlighted category first, otherwise by amount (Kotlin `onCategoryClicked` re-sorting). */
function ordered(amounts: readonly CategoryAmount[], selected: Category | null): readonly CategoryAmount[] {
  const byAmount = [...amounts].sort((a, b) => b.amount - a.amount);
  if (selected == null) return byAmount;
  const isSelected = (it: CategoryAmount) => it.category?.id === selected.id;
  return [...byAmount.filter(isSelected), ...byAmount.filter((it) => !isSelected(it))];
}

export function usePieChartScreen(screen: PieChartStatisticScreen) {
  const startDayOfMonth = useAppContext((s) => s.startDayOfMonth);
  // per screen: the report's transactions travel in the screen, not in the query key
  const [screenKey] = useState(() => Crypto.randomUUID());
  const [period, setPeriod] = useState<TimePeriod>(() => useAppContext.getState().selectedPeriod);
  const [selected, setSelected] = useState<Category | null>(null);
  const [periodModal, setPeriodModal] = useState<TimePeriod | null>(null);

  const baseCurrency = useScreenQuery({
    queryKey: ['pieChart', 'baseCurrency'],
    meta: { tables: [SETTINGS_TABLE] },
    queryFn: async () => (await findFirst()).currency,
  }).data;
  const accounts = useAllAccounts();

  const accountIdFilterList = screen.accountList;
  const chart = useScreenQuery({
    queryKey: ['pieChart', screenKey, period, startDayOfMonth, baseCurrency],
    enabled: baseCurrency != null,
    meta: {
      tables: [TRANSACTIONS_TABLE, ACCOUNTS_TABLE, CATEGORIES_TABLE, RATES_IN_USE_TABLE],
      settings: PIE_CHART_SETTINGS,
    },
    queryFn: async () => {
      // the opening screen's own "transfers as income / expense" (the account screen: the setting; the report: its
      // switch), so the chart's total matches the totals there (Kotlin also required the setting)
      const treatTransferAsIncExp = accountIdFilterList.length !== 0 && screen.treatTransfersAsIncomeExpense;
      const result = await loadPieChart({
        baseCurrency: baseCurrency!,
        range: toRange(period, startDayOfMonth),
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
    // updates the app's selected period too (Kotlin `incrementMonthPeriod`)
    const next = stepSelectedMonth(shownPeriod, increment);
    if (next != null) load(next);
  };

  return {
    transactionType: screen.type,
    period: shownPeriod,
    startDayOfMonth,
    /** '' until loaded */
    baseCurrency: baseCurrency ?? '',
    loading: baseCurrency == null || chart == null,
    totalAmount: chart?.totalAmount ?? 0,
    /** currencies left out of the chart (no exchange rate) */
    missingCurrencies: chart?.missingCurrencies ?? [],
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
      setSelectedPeriod(next);
      load(next);
    },
    /** Kotlin `onCategoryClicked`: toggles the highlight (null = Unspecified clears it). */
    clickCategory: (category: Category | null) =>
      setSelected((current) => (category == null || category.id === current?.id ? null : category)),
  };
}
