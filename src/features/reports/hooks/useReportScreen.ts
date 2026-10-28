/**
 * Report screen state (Kotlin `ReportViewModel`): the applied filter and the report built from it, the data the
 * filter sheet offers (accounts, categories incl. "Unspecified", tags with a debounced search), and the actions —
 * apply/clean the filter, export the report as CSV, pay/skip its planned payments.
 *
 * The report is a query keyed by each "Apply" (Kotlin recomputed on every apply), so writes to the transactions
 * (pay/skip, edits elsewhere) rebuild it like Kotlin's refresh after pay/skip.
 */
import { keepPreviousData } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { useEffect, useState } from 'react';
import { createFile, type CreatedFile, shareFile } from '@fern/core/files';
import { t } from '@fern/core/i18n';
import { showToast } from '@fern/core/toast';
import { useAppContext } from '@fern/core/appContext';
import { appDataStore } from '@fern/core/storage/jsonStore';
import type { Category } from '@fern/features/categories/data/categories';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { findFirst, SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@fern/features/tags/data/tags';
import { TRANSACTIONS_TABLE, TransactionType } from '@fern/features/transactions/data/transactions';
import { toRange } from '@fern/core/time/period';
import * as Crypto from 'expo-crypto';
import { ARGB_GRAY } from '@fern/core/colors';
import { fileTimestampNow } from '@fern/core/time/format';
import { exportCsvToFile } from '@fern/features/backup/logic/csvExport';
import { loadCategories, loadAccounts, payOrSkipPlanned, searchTags, skipAllPlanned } from '../logic/reportData';
import {
  buildReport,
  EMPTY_TOTALS,
  filterReportTransactionRows,
  type ReportQuery,
  reportIncomeExpenses,
} from '../logic/report';
import { type ReportFilter, validate } from '../logic/reportFilter';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';
import { actionFailed } from '@fern/core/failures';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const SHOW_ACCOUNT_COLORS_SETTINGS: readonly string[] = ['feature_show_account_color'];

/** Kotlin `tagSearchDebounceTimeInMills` */
const TAG_SEARCH_DEBOUNCE_MS = 500;
/** Kotlin `Features.showAccountColorsInTransactions` (data store key `feature_<key>`) */
const SHOW_ACCOUNT_COLORS_KEY = 'feature_show_account_color';

/** The "show account colors" switch (data store). */
export function readShowAccountColors(): boolean {
  return appDataStore.get<boolean>(SHOW_ACCOUNT_COLORS_KEY) ?? false;
}

/** The "Unspecified" pseudo category (a new id per screen, like the Kotlin VM's). */
function unspecifiedCategory(): Category {
  return {
    name: t('unspecified'),
    color: ARGB_GRAY,
    icon: null,
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
}

/**
 * Writes the report's transactions as CSV to `file`, then the share sheet; failures end in a toast or the log
 * (outside the hook: React Compiler can't compile `try` with value blocks or `finally` yet).
 */
async function writeReport(
  file: CreatedFile,
  query: Omit<ReportQuery, 'range'>,
  startDayOfMonth: number,
): Promise<void> {
  try {
    const range = query.filter.period != null ? toRange(query.filter.period, startDayOfMonth) : null;
    const rows = await filterReportTransactionRows({ ...query, range });
    if (!(await exportCsvToFile(file.uri, rows))) {
      showToast(t('export_failed', t('export_write_failed')));
      return;
    }
    await shareFile(file, 'text/csv');
  } catch (e) {
    console.error('[report] export failed', e);
  }
}

/** All accounts (Kotlin `AccountsAct`), shared with the pie chart screen. */
export function useAllAccounts() {
  return useScreenQuery({
    queryKey: ['reportAccounts'],
    meta: { tables: [ACCOUNTS_TABLE] },
    queryFn: loadAccounts,
    // every refetch hands out the fetched instances (like the other report queries)
    structuralSharing: false,
  }).data;
}

interface Applied {
  /** the filter shown (Kotlin `state.filter`) */
  readonly filter: ReportFilter | null;
  /** bumps on every "Apply" (the report's query key) */
  readonly revision: number;
  /**
   * "Clean filter" (Kotlin `OnFilter(null)`): zeroes the report and shows all accounts but keeps showing the last
   * filter (its chips, the export and the transfers switch still use it).
   */
  readonly cleared: boolean;
}

export function useReportScreen() {
  const startDayOfMonth = useAppContext((s) => s.startDayOfMonth);
  const [unspecified] = useState(unspecifiedCategory);
  const [applied, setApplied] = useState<Applied>({ filter: null, revision: 0, cleared: false });
  const [transfersAsIncExp, setTransfersAsIncExp] = useState(false);
  // after "Clean filter" the totals read 0 until the transfers switch recomputes them from the last report (Kotlin)
  const [totalsRevealed, setTotalsRevealed] = useState(false);
  const [upcomingExpanded, setUpcomingExpanded] = useState(false);
  const [overdueExpanded, setOverdueExpanded] = useState(false);
  const [filterVisible, setFilterVisible] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const [tagQuery, setTagQuery] = useState('');

  useEffect(() => {
    if (tagSearch === tagQuery) return;
    const timer = setTimeout(() => setTagQuery(tagSearch), TAG_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [tagSearch, tagQuery]);

  const baseCurrency = useScreenQuery({
    queryKey: ['report', 'baseCurrency'],
    meta: { tables: [SETTINGS_TABLE] },
    queryFn: async () => (await findFirst()).currency,
  }).data;
  const allAccounts = useAllAccounts();
  const categories = useScreenQuery({
    queryKey: ['report', 'categories', unspecified.id],
    meta: { tables: [CATEGORIES_TABLE] },
    queryFn: async () => [unspecified, ...(await loadCategories())],
    structuralSharing: false,
  }).data;
  const allTags = useScreenQuery({
    queryKey: ['report', 'tags', tagQuery],
    meta: { tables: [TAGS_TABLE] },
    queryFn: () => searchTags(tagQuery),
    structuralSharing: false,
    placeholderData: keepPreviousData,
  }).data;
  const showAccountColors =
    useScreenQuery({
      queryKey: ['feature', SHOW_ACCOUNT_COLORS_KEY],
      meta: { settings: SHOW_ACCOUNT_COLORS_SETTINGS },
      queryFn: readShowAccountColors,
    }).data ?? false;

  const { filter, revision, cleared } = applied;
  const reportQuery = useScreenQuery({
    queryKey: ['report', revision, baseCurrency, startDayOfMonth, unspecified.id],
    enabled: filter != null && !cleared && baseCurrency != null,
    meta: { tables: [TRANSACTIONS_TABLE, ACCOUNTS_TABLE, RATES_IN_USE_TABLE, TAGS_TABLE, TAGS_ASSOCIATION_TABLE] },
    queryFn: async () => {
      const f = filter!;
      return buildReport({
        filter: f,
        baseCurrency: baseCurrency!,
        unspecifiedCategoryId: unspecified.id,
        range: f.period != null ? toRange(f.period, startDayOfMonth) : null,
      });
    },
    structuralSharing: false,
    placeholderData: keepPreviousData,
  });
  const report = filter != null && !cleared ? (reportQuery.data ?? null) : null;
  // Kotlin's `historyIncomeExpense`: the last built report's totals
  const lastTotals = reportQuery.data?.incomeExpense ?? EMPTY_TOTALS;
  const totals = report?.incomeExpense ?? (cleared && totalsRevealed ? lastTotals : null);
  const { income, expenses } =
    totals != null ? reportIncomeExpenses(totals, transfersAsIncExp) : { income: 0, expenses: 0 };
  const accounts = report?.accounts ?? allAccounts ?? [];

  // a failed user action: logged and shown ("That didn't work")
  const logFailure = (action: string) => actionFailed(`report ${action}`);

  return {
    baseCurrency: baseCurrency ?? '',
    startDayOfMonth,
    filter,
    history: report?.history ?? [],
    balance: report?.balance ?? 0,
    /** currencies left out of the report's totals (no exchange rate) */
    missingCurrencies: report?.missingCurrencies ?? [],
    income,
    expenses,
    upcoming: {
      trns: report?.upcoming ?? [],
      expanded: upcomingExpanded,
      income: report?.upcomingIncomeExpense.income.toNumber() ?? 0,
      expenses: report?.upcomingIncomeExpense.expense.toNumber() ?? 0,
    },
    overdue: {
      trns: report?.overdue ?? [],
      expanded: overdueExpanded,
      income: report?.overdueIncomeExpense.income.toNumber() ?? 0,
      expenses: report?.overdueIncomeExpense.expense.toNumber() ?? 0,
    },
    /** the filter's accounts once a report is built, otherwise all */
    accounts,
    /** every account, for the filter sheet (a filter can always be widened again) */
    allAccounts: allAccounts ?? accounts,
    categories: categories ?? [unspecified],
    allTags: allTags ?? [],
    transactions: report?.transactions ?? [],
    accountIdFilters: report?.accountIdFilters ?? [],
    showTransfersAsIncExpSwitch: filter?.trnTypes.includes(TransactionType.TRANSFER) ?? false,
    transfersAsIncExp,
    showAccountColors,
    loading: reportQuery.isFetching || exporting,
    filterVisible,
    setFilterVisible,
    setUpcomingExpanded,
    setOverdueExpanded,
    /** Kotlin `onTagSearch` (debounced) */
    searchTags: setTagSearch,
    setTransfersAsIncExp: (value: boolean) => {
      setTransfersAsIncExp(value);
      setTotalsRevealed(true);
    },
    /** Kotlin `OnFilter`: null = "Clean filter"; an invalid filter is ignored. */
    applyFilter: (next: ReportFilter | null) => {
      if (next == null) {
        setApplied((prev) => ({ ...prev, cleared: true }));
        setTotalsRevealed(false);
      } else if (validate(next)) {
        setApplied((prev) => ({ filter: next, revision: prev.revision + 1, cleared: false }));
      }
    },
    /** Kotlin `export`: the filtered transactions as a CSV in a file the user creates, then the share sheet. */
    exportReport: async () => {
      if (filter == null || !validate(filter) || baseCurrency == null) return;
      const file = await createFile(`FernWalletReport-${fileTimestampNow()}.csv`, 'application/csv');
      if (file == null) return;
      setExporting(true);
      await writeReport(file, { filter, baseCurrency, unspecifiedCategoryId: unspecified.id }, startDayOfMonth);
      setExporting(false);
    },
    payOrGet: (trn: TransactionItem) => void payOrSkipPlanned(trn, false).catch(logFailure('pay')),
    skip: (trn: TransactionItem) => void payOrSkipPlanned(trn, true).catch(logFailure('skip')),
    skipAll: (trns: readonly TransactionItem[]) => void skipAllPlanned(trns).catch(logFailure('skip all')),
  };
}
