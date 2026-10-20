/**
 * Account / category detail screen state (Kotlin `TransactionsViewModel`): the period's numbers, history and planned
 * payments for the route's account / category (keyed by the route params, so a pushed Transactions screen shows its
 * own data), the period (app-wide selected period), the screen's dialogs, and its actions.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { stepSelectedMonth, useAppContext } from '@ivy/core/appContext';
import type { Category } from '@ivy/features/categories/data/categories';
import type { TimePeriod } from '@ivy/core/time/period';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { ACCOUNTS_TABLE } from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { PLANNED_PAYMENT_RULES_TABLE } from '@ivy/features/planned/data/plannedPaymentRules';
import { SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@ivy/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '../data/transactions';
import { loadTransactionsScreen, type TransactionsTarget } from '../logic/loadTransactionsScreen';
import {
  deleteAccount,
  deleteCategory,
  deletionConfirmed,
  editAccount,
  editCategory,
  payOrGet,
  skipTransaction,
  skipTransactions,
} from '../logic/transactionsActions';
import { useShowAccountColors } from './useShowAccountColors';
import type { TransactionItem } from '@ivy/features/transactions/logic/transactionItem';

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

/** A stable id per in-memory transaction list (route payload), for the query key. */
const payloadIds = new WeakMap<object, number>();
let nextPayloadId = 1;
function payloadId(list: readonly TransactionItem[]): number {
  if (list.length === 0) return 0;
  let id = payloadIds.get(list);
  if (id == null) {
    id = nextPayloadId++;
    payloadIds.set(list, id);
  }
  return id;
}

interface PeriodState {
  readonly period: TimePeriod;
  readonly startDayOfMonth: number;
}

/**
 * The app-wide selected period (`useAppContext`): read when the screen is shown, like Kotlin's
 * `start(screen)` (`timePeriod = ivyContext.selectedPeriod`), so returning from a screen that changed it shows the new
 * period. Changes made here are stored there too (period chooser, month arrows).
 */
function useSelectedPeriod(): [PeriodState, (period: TimePeriod) => void] {
  const [state, setState] = useState<PeriodState>(() => {
    const ctx = useAppContext.getState();
    return { period: ctx.selectedPeriod, startDayOfMonth: ctx.startDayOfMonth };
  });
  useFocusEffect(
    useCallback(() => {
      const ctx = useAppContext.getState();
      setState((s) =>
        s.period === ctx.selectedPeriod && s.startDayOfMonth === ctx.startDayOfMonth
          ? s
          : { period: ctx.selectedPeriod, startDayOfMonth: ctx.startDayOfMonth },
      );
    }, []),
  );
  const setPeriod = useCallback((period: TimePeriod) => setState((s) => ({ ...s, period })), []);
  return [state, setPeriod];
}

export function useTransactionsScreen(target: TransactionsTarget) {
  const [{ period, startDayOfMonth }, setPeriod] = useSelectedPeriod();
  const showAccountColors = useShowAccountColors();

  const { accountId, categoryId, unspecifiedCategory, accountIdFilterList, transactions } = target;
  const query = useQuery({
    queryKey: [
      'transactionsScreen',
      { accountId, categoryId, unspecifiedCategory, accountIdFilterList, payload: payloadId(transactions) },
      period,
      startDayOfMonth,
    ],
    meta: { tables: TABLES, settings: true },
    queryFn: () => loadTransactionsScreen(target, period, startDayOfMonth),
    // a period change keeps showing the previous period until the new one is loaded (no loading flash)
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const account: Account | null = data?.account ?? null;
  const category: Category | null = data?.category ?? null;

  const [upcomingExpanded, setUpcomingExpanded] = useState(false);
  const [overdueExpanded, setOverdueExpanded] = useState(true);
  const [skipAllVisible, setSkipAllVisible] = useState(false);
  const [periodChooserVisible, setPeriodChooserVisible] = useState(false);
  // delete: step 1 (confirm) → step 2 (type the name)
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [confirmNameVisible, setConfirmNameVisible] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const changeMonth = (increment: number): void => {
    const next = stepSelectedMonth(period, increment);
    if (next != null) setPeriod(next);
  };

  const closeDelete = (): void => {
    setConfirmText('');
    setConfirmNameVisible(false);
    setDeleteVisible(false);
  };

  return {
    period,
    startDayOfMonth,
    /** null while loading */
    data,
    loading: data == null,
    account,
    category,
    showAccountColors,

    upcomingExpanded,
    setUpcomingExpanded,
    overdueExpanded,
    setOverdueExpanded,

    /** the period chooser stores the period app-wide itself */
    periodChooserVisible,
    setPeriodChooserVisible,
    setPeriod,
    nextMonth: () => changeMonth(1),
    previousMonth: () => changeMonth(-1),

    payOrGet: (transaction: TransactionItem) => payOrGet(transaction),
    skip: (transaction: TransactionItem) => skipTransaction(transaction),
    skipAllVisible,
    setSkipAllVisible,
    /** skips every overdue planned payment */
    skipAll: async () => {
      setSkipAllVisible(false);
      await skipTransactions(data?.overdue.trns ?? []);
    },

    editAccount: (acc: Account, newBalance: number) => editAccount(acc, newBalance),
    editCategory: (updatedCategory: Category) => editCategory(updatedCategory),

    deleteVisible,
    showDelete: () => setDeleteVisible(true),
    confirmNameVisible,
    showConfirmName: () => setConfirmNameVisible(true),
    confirmText,
    setConfirmText,
    /** Delete stays disabled until the typed name matches */
    deleteEnabled: deletionConfirmed(account, category, confirmText),
    closeDelete,
    /** deletes the account (with its transactions and planned payments) or the category, then goes back */
    delete: async () => {
      if (!deletionConfirmed(account, category, confirmText)) return;
      closeDelete();
      if (accountId != null) await deleteAccount(accountId);
      else if (categoryId != null) await deleteCategory(categoryId);
      else return;
      router.back();
    },
  };
}
