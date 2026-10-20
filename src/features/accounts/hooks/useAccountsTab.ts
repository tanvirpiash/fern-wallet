/**
 * Accounts tab state (Kotlin `AccountsViewModel`): accounts with balances and the totals (refetched on every write to
 * the tables they read — Kotlin reloaded on `DataObserver` account writes), the feature flags of the tab, the reorder
 * sheet and the reorder action.
 */
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { FeatureFlags } from '@ivy/features/feature-flags/data/featureFlags';
import { useFeature } from '@ivy/features/feature-flags/hooks/useFeature';
import { SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@ivy/features/transactions/data/transactions';
import { ACCOUNTS_TABLE } from '../data/accounts';
import { loadAccountsTab, reorderAccounts } from '../logic/accountsTab';

const TABLES = [ACCOUNTS_TABLE, TRANSACTIONS_TABLE, SETTINGS_TABLE, EXCHANGE_RATES_TABLE];

const readStartDayOfMonth = (): number => (appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx).startDayOfMonth;

export function useAccountsTab() {
  // the app context's start day of the month (Home puts the stored one there), read whenever the tab is shown
  const [startDayOfMonth, setStartDayOfMonth] = useState(readStartDayOfMonth);
  useFocusEffect(
    useCallback(() => {
      setStartDayOfMonth(readStartDayOfMonth());
    }, []),
  );

  const data = useQuery({
    queryKey: ['accountsTab', startDayOfMonth],
    meta: { tables: TABLES, settings: true },
    queryFn: () => loadAccountsTab(startDayOfMonth),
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
    reorder: (reorderedList: readonly AccountData[]) =>
      void reorderAccounts(reorderedList).catch((e: unknown) => console.error('[accounts] reorder failed', e)),
  };
}
