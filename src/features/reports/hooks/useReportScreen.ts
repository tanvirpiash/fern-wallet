/**
 * Report screen state (Kotlin `ReportViewModel`): the applied filter and the report built from it, the data the
 * filter sheet offers (accounts, categories incl. "Unspecified", tags with a debounced search), and the actions —
 * apply/clean the filter, export the report as CSV, pay/skip its planned payments.
 *
 * The report is a query keyed by each "Apply" (Kotlin recomputed on every apply), so writes to the transactions
 * (pay/skip, edits elsewhere) rebuild it like Kotlin's refresh after pay/skip.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { createFile, shareFile } from '@ivy/core/files';
import { t } from '@ivy/core/i18n';
import { useLegacyValue } from '@ivy/core/legacy';
import { appDataStore } from '@ivy/core/storage/jsonStore';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { ACCOUNTS_TABLE } from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { findFirst, SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@ivy/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@ivy/features/transactions/data/transactions';
import { UUID } from '@ivy/kotlin/UUID';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { getISOFormattedDateTime, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { Gray } from '@ivy/wallet/ui/theme/IvyColors';
import { exportCsvToFile } from '@ivy/features/backup/logic/csvExport';
import {
  loadCategories,
  loadLegacyAccounts,
  payOrSkipPlanned,
  periodRange,
  searchTags,
  skipAllPlanned,
} from '../logic/legacy';
import { buildReport, EMPTY_TOTALS, filterReportTransactionRows, reportIncomeExpenses } from '../logic/report';
import { type ReportFilter, validate } from '../logic/reportFilter';

/** Kotlin `tagSearchDebounceTimeInMills` */
const TAG_SEARCH_DEBOUNCE_MS = 500;
/** Kotlin `Features.showAccountColorsInTransactions` (data store key `feature_<key>`) */
const SHOW_ACCOUNT_COLORS_KEY = 'feature_show_account_color';

/** The "Unspecified" pseudo category (a new id per screen, like the Kotlin VM's). */
function unspecifiedCategory(): Category {
  return Category({
    name: NotBlankTrimmedString.unsafe(t('unspecified')),
    color: ColorInt(Gray.toArgb()),
    icon: null,
    id: CategoryId(UUID.randomUUID()),
    orderNum: 0.0,
  });
}

/** All accounts (legacy model), shared with the pie chart screen. */
export function useLegacyAccounts() {
  return useQuery({
    queryKey: ['legacyAccounts'],
    meta: { tables: [ACCOUNTS_TABLE] },
    queryFn: loadLegacyAccounts,
    // legacy models hold interned value objects: keep the fetched instances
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
  const ivyContext = ivyWalletCtx();
  const startDayOfMonth = useLegacyValue(() => ivyContext.startDayOfMonth);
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

  const baseCurrency = useQuery({
    queryKey: ['report', 'baseCurrency'],
    meta: { tables: [SETTINGS_TABLE] },
    queryFn: async () => (await findFirst()).currency,
  }).data;
  const allAccounts = useLegacyAccounts();
  const categories = useQuery({
    queryKey: ['report', 'categories', unspecified.id.value],
    meta: { tables: [CATEGORIES_TABLE] },
    queryFn: async () => [unspecified, ...(await loadCategories())],
    structuralSharing: false,
  }).data;
  const allTags = useQuery({
    queryKey: ['report', 'tags', tagQuery],
    meta: { tables: [TAGS_TABLE] },
    queryFn: () => searchTags(tagQuery),
    structuralSharing: false,
    placeholderData: keepPreviousData,
  }).data;
  const showAccountColors =
    useQuery({
      queryKey: ['feature', SHOW_ACCOUNT_COLORS_KEY],
      meta: { settings: true },
      queryFn: () => appDataStore.get<boolean>(SHOW_ACCOUNT_COLORS_KEY) ?? false,
    }).data ?? false;

  const { filter, revision, cleared } = applied;
  const reportQuery = useQuery({
    queryKey: ['report', revision, baseCurrency, startDayOfMonth, unspecified.id.value],
    enabled: filter != null && !cleared && baseCurrency != null,
    meta: { tables: [TRANSACTIONS_TABLE, ACCOUNTS_TABLE, EXCHANGE_RATES_TABLE, TAGS_TABLE, TAGS_ASSOCIATION_TABLE] },
    queryFn: async () => {
      const f = filter!;
      return buildReport({
        filter: f,
        baseCurrency: baseCurrency!,
        accounts: f.accounts,
        unspecifiedCategoryId: unspecified.id.value,
        range: f.period != null ? await periodRange(f.period, startDayOfMonth) : null,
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

  const logFailure = (action: string) => (e: unknown) => console.error(`[report] ${action} failed`, e);

  return {
    baseCurrency: baseCurrency ?? '',
    startDayOfMonth,
    filter,
    history: report?.history ?? [],
    balance: report?.balance ?? 0,
    income,
    expenses,
    upcoming: {
      trns: report?.upcoming ?? [],
      expanded: upcomingExpanded,
      income: report?.upcomingIncomeExpense.income.toDouble() ?? 0,
      expenses: report?.upcomingIncomeExpense.expense.toDouble() ?? 0,
    },
    overdue: {
      trns: report?.overdue ?? [],
      expanded: overdueExpanded,
      income: report?.overdueIncomeExpense.income.toDouble() ?? 0,
      expenses: report?.overdueIncomeExpense.expense.toDouble() ?? 0,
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
    /** Kotlin `export`: the filtered transactions as an Ivy CSV in a file the user creates, then the share sheet. */
    exportReport: async () => {
      if (filter == null || !validate(filter) || baseCurrency == null) return;
      const fileUri = await createFile(
        `IvyWalletReport-${getISOFormattedDateTime(timeNowUTC())}.csv`,
        'application/csv',
      );
      if (fileUri == null) return;
      setExporting(true);
      try {
        const range = filter.period != null ? await periodRange(filter.period, startDayOfMonth) : null;
        const rows = await filterReportTransactionRows({
          filter,
          baseCurrency,
          accounts,
          unspecifiedCategoryId: unspecified.id.value,
          range,
        });
        await exportCsvToFile(fileUri, rows);
        await shareFile(fileUri, 'text/csv');
      } catch (e) {
        logFailure('export')(e);
      } finally {
        setExporting(false);
      }
    },
    payOrGet: (trn: LegacyTransaction) => void payOrSkipPlanned(trn, false).catch(logFailure('pay')),
    skip: (trn: LegacyTransaction) => void payOrSkipPlanned(trn, true).catch(logFailure('skip')),
    skipAll: (trns: readonly LegacyTransaction[]) => void skipAllPlanned(trns).catch(logFailure('skip all')),
  };
}
