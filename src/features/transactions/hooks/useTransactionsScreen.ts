/**
 * Account / category detail screen state (Kotlin `TransactionsViewModel`): the period's numbers, history and planned
 * payments for the route's account / category (keyed by the route params, so a pushed Transactions screen shows its
 * own data), the period (app-wide selected period), the screen's dialogs, and its actions.
 */
import { keepPreviousData } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { setSelectedPeriod, stepSelectedMonth, useAppContext } from '@fern/core/appContext';
import type { Category } from '@fern/features/categories/data/categories';
import type { TimePeriod } from '@fern/core/time/period';
import type { Account } from '@fern/features/accounts/data/accounts';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import type { ValidAccount } from '@fern/features/accounts/logic/accounts';
import { LOAN_RECORDS_TABLE } from '@fern/features/loans/data/loanRecords';
import { LOANS_TABLE } from '@fern/features/loans/data/loans';
import { t } from '@fern/core/i18n';
import { showToast } from '@fern/core/toast';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { PLANNED_PAYMENT_RULES_TABLE } from '@fern/features/planned/data/plannedPaymentRules';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@fern/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '../data/transactions';
import { loadTransactionsScreen, type TransactionsTarget } from '../logic/loadTransactionsScreen';
import {
  deleteAccount,
  deleteCategory,
  deletionConfirmed,
  editAccount,
  editCategory,
  loanMoveOptions,
  payOrGet,
  skipTransaction,
  skipTransactions,
} from '../logic/transactionsActions';
import { useShowAccountColors } from './useShowAccountColors';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';
import { useHoldBack } from '@fern/navigation/routing';
import { PrefKey } from '@fern/core/storage/prefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const TRANSACTIONS_SETTINGS: readonly string[] = [PrefKey.transfersAsIncomeExpense];

const TABLES = [
  ACCOUNTS_TABLE,
  CATEGORIES_TABLE,
  TRANSACTIONS_TABLE,
  PLANNED_PAYMENT_RULES_TABLE,
  SETTINGS_TABLE,
  RATES_IN_USE_TABLE,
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
 * `start(screen)` (`timePeriod = context.selectedPeriod`), so returning from a screen that changed it shows the new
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
  const setPeriod = useCallback((period: TimePeriod) => {
    setSelectedPeriod(period);
    setState((s) => ({ ...s, period }));
  }, []);
  return [state, setPeriod];
}

export function useTransactionsScreen(target: TransactionsTarget) {
  const holdBack = useHoldBack();
  const [{ period, startDayOfMonth }, setPeriod] = useSelectedPeriod();
  const showAccountColors = useShowAccountColors();

  const { accountId, categoryId, unspecifiedCategory, accountIdFilterList, transactions } = target;
  const query = useScreenQuery({
    queryKey: [
      'transactionsScreen',
      { accountId, categoryId, unspecifiedCategory, accountIdFilterList, payload: payloadId(transactions) },
      period,
      startDayOfMonth,
    ],
    meta: { tables: TABLES, settings: TRANSACTIONS_SETTINGS },
    queryFn: () => loadTransactionsScreen(target, period, startDayOfMonth),
    // a period change keeps showing the previous period until the new one is loaded (no loading flash)
    placeholderData: keepPreviousData,
  });
  const data = query.data;
  const account: Account | null = data?.account ?? null;
  const category: Category | null = data?.category ?? null;
  // deleting an account that has loans asks first where they move (user decision 2026-10-25)
  const loanMove = useScreenQuery({
    queryKey: ['loanMoveOptions', accountId],
    meta: { tables: [ACCOUNTS_TABLE, LOANS_TABLE, LOAN_RECORDS_TABLE, SETTINGS_TABLE] },
    queryFn: () => loanMoveOptions(accountId!),
    enabled: accountId != null,
  });

  const [upcomingExpanded, setUpcomingExpanded] = useState(false);
  const [overdueExpanded, setOverdueExpanded] = useState(true);
  const [skipAllVisible, setSkipAllVisible] = useState(false);
  const [periodChooserVisible, setPeriodChooserVisible] = useState(false);
  // delete: (an account with loans: step 0, where they move) → step 1 (confirm) → step 2 (type the name)
  const [moveLoansVisible, setMoveLoansVisible] = useState(false);
  const [moveLoansTo, setMoveLoansTo] = useState<ValidAccount | null>(null);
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
    setMoveLoansVisible(false);
    setMoveLoansTo(null);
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

    /** where an account's loans can move (null for a category / while loading) */
    loanMove: loanMove.data ?? null,
    /** step 0 of deleting an account with loans: pick the account they move to */
    moveLoansVisible,
    moveLoansTo,
    setMoveLoansTo,
    /** the picked account has another currency: the loans' amounts aren't converted */
    moveLoansOtherCurrency: moveLoansTo != null && moveLoansTo.currency !== loanMove.data?.currency,
    /** on to the confirmation once an account is picked */
    continueToDelete: () => {
      if (moveLoansTo == null) return;
      setMoveLoansVisible(false);
      setDeleteVisible(true);
    },
    deleteVisible,
    /** an account's delete waits for its loan count (if still loading), then goes on */
    showDelete: async () => {
      if (accountId != null) {
        const options = loanMove.data ?? (await loanMove.refetch()).data;
        if (options == null) {
          showToast(t('account_delete_failed'));
          return;
        }
        if (options.loanCount > 0) {
          setMoveLoansVisible(true);
          return;
        }
      }
      setDeleteVisible(true);
    },
    confirmNameVisible,
    showConfirmName: () => setConfirmNameVisible(true),
    confirmText,
    setConfirmText,
    /** Delete stays disabled until the typed name matches */
    deleteEnabled: deletionConfirmed(account, category, confirmText),
    closeDelete,
    /**
     * deletes the account (with its transactions and planned payments; its loans move to `moveLoansTo`) or the
     * category, then goes back
     */
    delete: async () => {
      if (!deletionConfirmed(account, category, confirmText)) return;
      closeDelete();
      if (accountId != null) {
        const moveLoansToId = moveLoansTo?.id ?? null;
        try {
          await holdBack(deleteAccount(accountId, moveLoansToId));
        } catch (e) {
          // e.g. a loan added meanwhile (nowhere to move it): nothing was deleted
          console.error(e);
          showToast(t('account_delete_failed'));
          return;
        }
      } else if (categoryId != null) await holdBack(deleteCategory(categoryId));
      else return;
      router.back();
    },
  };
}
