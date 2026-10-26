/**
 * Every query that reads settings lists them in `meta.settings` and refetches only when one of those changes
 * (`@fern/core/query`). A setting a loader reads but its query doesn't list would leave the screen stale after the
 * user changes it: this runs each loader on a seeded database, records every prefs / data store key it reads and
 * checks the query's list covers them.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from './db/inMemoryDb';
import { DUE_AND_RANGES, seed } from './repositoryDataSets';
import { settingMatches } from '@fern/core/query';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { useAppContext } from '@fern/core/appContext';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { currentMonthPeriod } from '@fern/core/time/period';
import { ACCOUNTS_TAB_SETTINGS } from '@fern/features/accounts/hooks/useAccountsTab';
import { loadAccountsTab } from '@fern/features/accounts/logic/accountsTab';
import { BALANCE_SETTINGS } from '@fern/features/balance/hooks/useBalanceScreen';
import { loadBalance } from '@fern/features/balance/logic/balance';
import { BUDGETS_SETTINGS } from '@fern/features/budgets/hooks/useBudgetsScreen';
import { loadBudgetsOverview } from '@fern/features/budgets/logic/loadBudgets';
import { CATEGORIES_DISPLAY_SETTINGS, CATEGORIES_SETTINGS } from '@fern/features/categories/hooks/useCategoriesScreen';
import { readCategoriesDisplaySettings } from '@fern/features/categories/logic/displaySettings';
import { loadCategoriesWithStats } from '@fern/features/categories/logic/loadCategories';
import { DRIVE_BACKUP_SETTINGS } from '@fern/features/drive-backup/hooks/useDriveBackupScreen';
import { readDriveBackupSettings } from '@fern/features/drive-backup/data/driveBackupPrefs';
import { HOME_SETTINGS } from '@fern/features/home/hooks/useHomeScreen';
import { loadHome } from '@fern/features/home/logic/loadHome';
import { LOANS_SETTINGS } from '@fern/features/loans/hooks/useLoansScreen';
import { loadLoans } from '@fern/features/loans/logic/loanList';
import { PIE_CHART_SETTINGS } from '@fern/features/piechart/hooks/usePieChartScreen';
import { loadPieChart } from '@fern/features/piechart/logic/pieChart';
import { readShowAccountColors, SHOW_ACCOUNT_COLORS_SETTINGS } from '@fern/features/reports/hooks/useReportScreen';
import {
  SETTINGS_TOGGLES_SETTINGS,
  START_DAY_SETTINGS,
  TIME_ZONE_SETTINGS,
} from '@fern/features/settings/hooks/useSettingsScreen';
import { readStartDayOfMonth, readToggles } from '@fern/features/settings/logic/settingsActions';
import { readTimeZoneChoice } from '@fern/features/settings/logic/timeZones';
import { TRANSACTIONS_SETTINGS } from '@fern/features/transactions/hooks/useTransactionsScreen';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { loadTransactionsScreen } from '@fern/features/transactions/logic/loadTransactionsScreen';
import { TransactionsScreen } from '@fern/navigation/Screens';

/** Runs `load` and returns the settings keys it read. */
async function keysReadBy(load: () => unknown): Promise<string[]> {
  const read = new Set<string>();
  const spies = [
    ...(['getBoolean', 'getInt', 'getLong', 'getFloat', 'getString', 'getStringSet', 'has'] as const).map((name) => {
      const original = prefs[name].bind(prefs) as (key: string, ...rest: never[]) => unknown;
      return vi.spyOn(prefs, name).mockImplementation(((key: string, ...rest: never[]) => {
        read.add(key);
        return original(key, ...rest);
      }) as never);
    }),
    // the app-wide store's start day comes from the "start date of month" setting
    (() => {
      const original = useAppContext.getState;
      return vi.spyOn(useAppContext, 'getState').mockImplementation(() => {
        const state = original();
        return new Proxy(state, {
          get(target, property, receiver) {
            if (property === 'startDayOfMonth') read.add(PrefKey.startDateOfMonth);
            return Reflect.get(target, property, receiver);
          },
        });
      });
    })(),
    (() => {
      const original = appDataStore.get.bind(appDataStore);
      return vi.spyOn(appDataStore, 'get').mockImplementation(((key: string) => {
        read.add(key);
        return original(key);
      }) as never);
    })(),
  ];
  try {
    await load();
  } finally {
    for (const spy of spies) spy.mockRestore();
  }
  return [...read].sort();
}

const month = () => currentMonthPeriod(1);

const QUERIES: { readonly name: string; readonly declared: readonly string[]; readonly load: () => unknown }[] = [
  { name: 'Home', declared: HOME_SETTINGS, load: () => loadHome(month(), 1) },
  { name: 'Accounts tab', declared: ACCOUNTS_TAB_SETTINGS, load: () => loadAccountsTab(1) },
  { name: 'Balance', declared: BALANCE_SETTINGS, load: () => loadBalance(month(), 1) },
  { name: 'Budgets', declared: BUDGETS_SETTINGS, load: () => loadBudgetsOverview() },
  { name: 'Categories', declared: CATEGORIES_SETTINGS, load: () => loadCategoriesWithStats() },
  { name: 'Categories display', declared: CATEGORIES_DISPLAY_SETTINGS, load: () => readCategoriesDisplaySettings() },
  { name: 'Drive backup', declared: DRIVE_BACKUP_SETTINGS, load: () => readDriveBackupSettings() },
  { name: 'Loans', declared: LOANS_SETTINGS, load: () => loadLoans() },
  {
    name: 'Pie chart',
    declared: PIE_CHART_SETTINGS,
    load: () =>
      loadPieChart({
        baseCurrency: 'USD',
        range: { from: null, to: null },
        type: TransactionType.EXPENSE,
        accountIdFilterList: [],
        treatTransferAsIncExp: false,
        existingTransactions: [],
        showAccountTransfersCategory: false,
      }),
  },
  { name: 'Report account colors', declared: SHOW_ACCOUNT_COLORS_SETTINGS, load: () => readShowAccountColors() },
  { name: 'Settings toggles', declared: SETTINGS_TOGGLES_SETTINGS, load: () => readToggles() },
  { name: 'Settings start day', declared: START_DAY_SETTINGS, load: () => readStartDayOfMonth() },
  { name: 'Settings time zone', declared: TIME_ZONE_SETTINGS, load: () => readTimeZoneChoice() },
  ...(['usd', 'eur'] as const).map((accountId) => ({
    name: `Transactions (account ${accountId})`,
    declared: TRANSACTIONS_SETTINGS,
    load: () => loadTransactionsScreen(TransactionsScreen({ accountId }), month(), 1),
  })),
  {
    name: 'Transactions (category)',
    declared: TRANSACTIONS_SETTINGS,
    load: () => loadTransactionsScreen(TransactionsScreen({ categoryId: 'rent' }), month(), 1),
  },
];

describe('settings each query reads are in its meta.settings', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await seed(DUE_AND_RANGES);
  });
  afterAll(() => closeInMemoryDatabase());

  for (const query of QUERIES) {
    it(query.name, async () => {
      const read = await keysReadBy(query.load);
      const undeclared = read.filter((key) => !query.declared.some((declared) => settingMatches(declared, key)));
      expect(undeclared, `${query.name} reads settings its query doesn't list`).toEqual([]);
    });
  }
});
