/**
 * Account / category detail screen state (Kotlin `TransactionsViewModel`): the period's numbers, history and planned
 * payments for the route's account / category (keyed by the route params, so a pushed Transactions screen shows its
 * own data), the period (app-wide selected period), the screen's dialogs, and its actions.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { Category } from '@ivy/data/model/Category';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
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
function payloadId(list: readonly Transaction[]): number {
  if (list.length === 0) return 0;
  let id = payloadIds.get(list);
  if (id == null) {
    id = nextPayloadId++;
    payloadIds.set(list, id);
  }
  return id;
}

function walletCtx(): IvyWalletCtx {
  return appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx;
}

interface PeriodState {
  readonly period: TimePeriod;
  readonly startDayOfMonth: number;
}

/**
 * The app-wide selected period (`IvyWalletCtx`, a plain field): read when the screen is shown, like Kotlin's
 * `start(screen)` (`timePeriod = ivyContext.selectedPeriod`), so returning from a screen that changed it shows the new
 * period. Changes made here are stored there too (period chooser, month arrows).
 */
function useSelectedPeriod(): [PeriodState, (period: TimePeriod) => void] {
  const [state, setState] = useState<PeriodState>(() => {
    const ctx = walletCtx();
    return { period: ctx.selectedPeriod, startDayOfMonth: ctx.startDayOfMonth };
  });
  useFocusEffect(
    useCallback(() => {
      const ctx = walletCtx();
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
  const account: LegacyAccount | null = data?.account ?? null;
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
    const month = period.month;
    const year = period.year ?? dateNowUTC().year();
    if (month != null) setPeriod(incrementMonthPeriod(month, walletCtx(), increment, year));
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

    payOrGet: (transaction: Transaction) => payOrGet(transaction),
    skip: (transaction: Transaction) => skipTransaction(transaction),
    skipAllVisible,
    setSkipAllVisible,
    /** skips every overdue planned payment */
    skipAll: async () => {
      setSkipAllVisible(false);
      await skipTransactions(data?.overdue.trns ?? []);
    },

    editAccount: (acc: LegacyAccount, newBalance: number) => editAccount(acc, newBalance),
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
