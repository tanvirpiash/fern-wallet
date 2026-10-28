/**
 * Accounts tab state (Kotlin `AccountsViewModel`): accounts with balances and the totals (refetched on every write to
 * the tables they read — Kotlin reloaded on `DataObserver` account writes), the feature flags of the tab, the reorder
 * sheet and the reorder action.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { useState } from 'react';
import { useAppContext } from '@fern/core/appContext';
import type { AccountTabItem } from '../logic/accountsTab';
import { fetchAccountBalances } from './accountBalancesQuery';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { FeatureFlags } from '@fern/features/feature-flags/data/featureFlags';
import { useFeature } from '@fern/features/feature-flags/hooks/useFeature';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { ACCOUNTS_TABLE } from '../data/accounts';
import { loadAccountsTab, reorderAccounts } from '../logic/accountsTab';
import { PrefKey } from '@fern/core/storage/prefs';
import { runAction } from '@fern/core/failures';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const ACCOUNTS_TAB_SETTINGS: readonly string[] = [PrefKey.transfersAsIncomeExpense];

const TABLES = [ACCOUNTS_TABLE, TRANSACTIONS_TABLE, SETTINGS_TABLE, RATES_IN_USE_TABLE];

export function useAccountsTab() {
  // the app context's start day of the month (Home puts the stored one there)
  const startDayOfMonth = useAppContext((s) => s.startDayOfMonth);

  const data = useScreenQuery({
    queryKey: ['accountsTab', startDayOfMonth],
    meta: { tables: TABLES, settings: ACCOUNTS_TAB_SETTINGS, now: true },
    queryFn: async () => loadAccountsTab(startDayOfMonth, await fetchAccountBalances()),
  }).data;

  const compactAccountsModeEnabled = useFeature(FeatureFlags.compactAccountsMode);
  const hideTotalBalance = useFeature(FeatureFlags.hideTotalBalance);
  const [reorderVisible, setReorderVisible] = useState(false);

  return {
    /** null while loading */
    data: data ?? null,
    baseCurrency: data?.baseCurrency ?? '',
    accountsData: data?.accountsData ?? [],
    compactAccountsModeEnabled,
    hideTotalBalance,
    reorderVisible,
    setReorderVisible,
    reorder: (reorderedList: readonly AccountTabItem[]) =>
      runAction('reorder accounts', reorderAccounts(reorderedList)),
  };
}
