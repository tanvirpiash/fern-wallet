/**
 * Home tab state (Kotlin `HomeViewModel`): the period's data (`loadHome`, refetched on every write to the tables it
 * reads and on settings changes), the app-wide period (read whenever the tab is shown), the temporary balance /
 * income reveal, the sections' expanded flags, the sheets, and the actions.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { Routes } from '@ivy/navigation/Screens';
import { ACCOUNTS_TABLE } from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { selectMainTab } from '@ivy/features/main/hooks/useMainTab';
import { PLANNED_PAYMENT_RULES_TABLE } from '@ivy/features/planned/data/plannedPaymentRules';
import { SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@ivy/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@ivy/features/transactions/data/transactions';
import { useShowAccountColors } from '@ivy/features/transactions/hooks/useShowAccountColors';
import { type CustomerJourneyCard, dismissCustomerJourneyCard } from '../logic/customerJourney';
import {
  hasTransactions,
  initHomePeriod,
  payOrGet,
  setBuffer,
  shiftMonth,
  skipTransaction,
  skipTransactions,
  switchTheme,
  type HomePeriod,
} from '../logic/homeActions';
import { loadHome } from '../logic/loadHome';

const TABLES = [
  ACCOUNTS_TABLE,
  CATEGORIES_TABLE,
  TRANSACTIONS_TABLE,
  PLANNED_PAYMENT_RULES_TABLE,
  SETTINGS_TABLE,
  EXCHANGE_RATES_TABLE,
  TAGS_TABLE,
  TAGS_ASSOCIATION_TABLE,
];

/** Kotlin: "Showing Balance for 5s" */
const REVEAL_MS = 5000;

/**
 * Outlive the tab for the app session, like the Kotlin activity-scoped ViewModel / `IvyWalletCtx.moreMenuExpanded`:
 * the upcoming / overdue sections' expanded flags and the more menu (open it, go to Settings, come back: still open).
 */
const useHomeUi = create(() => ({ upcomingExpanded: false, overdueExpanded: false, moreMenuExpanded: false }));

const logFailure =
  (what: string) =>
  (e: unknown): void =>
    console.error(`[home] ${what} failed`, e);

function walletCtx(): IvyWalletCtx {
  return appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx;
}

/** `value` for `ms` after `reveal()`, then back (timer cleared on unmount). */
function useTemporaryReveal(ms: number): [boolean, () => void] {
  const [revealed, setRevealed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current != null) clearTimeout(timer.current);
    },
    [],
  );
  const reveal = useCallback(() => {
    setRevealed(true);
    if (timer.current != null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      setRevealed(false);
    }, ms);
  }, [ms]);
  return [revealed, reveal];
}

export function useHomeScreen() {
  // Kotlin `start()`: the start day + the app-wide selected period, each time the tab is shown
  const [{ period, startDayOfMonth }, setPeriodState] = useState<HomePeriod>(initHomePeriod);
  useFocusEffect(
    useCallback(() => {
      const next = initHomePeriod();
      setPeriodState((s) => (s.period === next.period && s.startDayOfMonth === next.startDayOfMonth ? s : next));
    }, []),
  );
  const setPeriod = useCallback((p: TimePeriod) => setPeriodState((s) => ({ ...s, period: p })), []);

  const data = useQuery({
    queryKey: ['home', period, startDayOfMonth],
    meta: { tables: TABLES, settings: true },
    queryFn: () => loadHome(period, startDayOfMonth),
    // a period change keeps showing the previous period until the new one is loaded (no loading flash)
    placeholderData: keepPreviousData,
  }).data;

  // Kotlin `reload`: "used to restore the theme when user imports locally backed up data"
  const theme = data?.theme;
  useEffect(() => {
    if (theme != null) walletCtx().switchTheme(theme);
  }, [theme]);

  const showAccountColors = useShowAccountColors();
  const { upcomingExpanded, overdueExpanded, moreMenuExpanded } = useHomeUi();
  // the list starts at the top on every mount, so the bar starts expanded too
  const [expanded, setExpanded] = useState(true);
  const [balanceRevealed, revealBalance] = useTemporaryReveal(REVEAL_MS);
  const [incomeRevealed, revealIncome] = useTemporaryReveal(REVEAL_MS);
  const [periodChooserVisible, setPeriodChooserVisible] = useState(false);
  const [bufferSheetVisible, setBufferSheetVisible] = useState(false);
  const [skipAllVisible, setSkipAllVisible] = useState(false);

  const hideBalance = (data?.hideBalance ?? false) && !balanceRevealed;
  const hideIncome = (data?.hideIncome ?? false) && !incomeRevealed;

  const changeMonth = (increment: number): void => {
    const next = shiftMonth(period, increment);
    if (next != null) setPeriod(next);
  };

  return {
    /** null while loading */
    data: data ?? null,
    loading: data == null,
    period,
    startDayOfMonth,
    hideBalance,
    hideIncome,
    showAccountColors,

    expanded,
    setExpanded,
    upcomingExpanded,
    setUpcomingExpanded: (value: boolean) => useHomeUi.setState({ upcomingExpanded: value }),
    overdueExpanded,
    setOverdueExpanded: (value: boolean) => useHomeUi.setState({ overdueExpanded: value }),
    moreMenuExpanded,
    setMoreMenuExpanded: (value: boolean) => useHomeUi.setState({ moreMenuExpanded: value }),

    /** the period chooser stores the period app-wide itself */
    periodChooserVisible,
    setPeriodChooserVisible,
    setPeriod,
    nextMonth: () => changeMonth(1),
    previousMonth: () => changeMonth(-1),

    /**
     * Kotlin `BalanceClick` / `HiddenBalanceClick`: a hidden balance shows for 5 s; else the Balance screen, or — with
     * no transactions yet — the Accounts tab to adjust the balance.
     */
    onBalanceClick: () => {
      if (hideBalance) {
        revealBalance();
        return;
      }
      void hasTransactions()
        .then((has) => {
          if (has) {
            router.push(Routes.balance);
          } else {
            selectMainTab('accounts');
            router.push(Routes.main);
          }
        })
        .catch(logFailure('balance click'));
    },
    /** Kotlin `HiddenIncomeClick` (5 s), else the income pie chart */
    onIncomeClick: () => {
      if (hideIncome) revealIncome();
      else router.push(Routes.pieChart.href({ type: TransactionType.INCOME }));
    },
    onExpensesClick: () => router.push(Routes.pieChart.href({ type: TransactionType.EXPENSE })),

    payOrGet: (transaction: Transaction) => void payOrGet(transaction).catch(logFailure('pay or get')),
    skip: (transaction: Transaction) => void skipTransaction(transaction).catch(logFailure('skip')),
    skipAllVisible,
    setSkipAllVisible,
    /** skips every overdue planned payment */
    skipAll: () => {
      setSkipAllVisible(false);
      void skipTransactions(data?.overdue.trns ?? []).catch(logFailure('skip all'));
    },

    bufferSheetVisible,
    setBufferSheetVisible,
    setBuffer: (buffer: number) => void setBuffer(buffer).catch(logFailure('set buffer')),
    switchTheme: () => void switchTheme().catch(logFailure('switch theme')),

    onCardAction: (card: CustomerJourneyCard) => {
      switch (card.action) {
        case 'accountsTab':
          selectMainTab('accounts');
          break;
        case 'addPlannedPayment':
          router.push(Routes.editPlanned.href({ type: TransactionType.EXPENSE, plannedPaymentRuleId: null }));
          break;
        case 'expensesPieChart':
          router.push(Routes.pieChart.href({ type: TransactionType.EXPENSE }));
          break;
      }
    },
    dismissCard: (card: CustomerJourneyCard) => dismissCustomerJourneyCard(card.id),
  };
}
