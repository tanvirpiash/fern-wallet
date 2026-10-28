/**
 * Main screen state (Kotlin `MainViewModel`): the selected tab, the base currency for the new-account sheet, the add
 * menu / new-account sheet, back handling, and the start that runs whenever the screen is shown.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useBackHandler } from '@fern/navigation/routing';
import type { CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import { createAccount, startMain } from '../logic/mainActions';
import { onMainBackPressed, selectMainTab, useMainTab, type MainTab } from './useMainTab';
import { runAction } from '@fern/core/failures';

const logFailure =
  (what: string) =>
  (e: unknown): void =>
    console.error(`[main] ${what} failed`, e);

export function useMainScreen() {
  const tab = useMainTab((s) => s.tab);
  const currency =
    useScreenQuery({ queryKey: ['baseCurrency'], meta: { tables: [SETTINGS_TABLE] }, queryFn: () => getBaseCurrency() })
      .data ?? '';

  const [addMenuVisible, setAddMenuVisible] = useState(false);
  const [accountSheetVisible, setAccountSheetVisible] = useState(false);

  // Kotlin `LaunchedEffect(Unit) { viewModel.start() }`: every time the screen is shown
  useFocusEffect(
    useCallback(() => {
      void startMain().catch(logFailure('start'));
    }, []),
  );
  useBackHandler(onMainBackPressed);

  return {
    tab,
    selectTab: (next: MainTab) => selectMainTab(next),
    /** swipe on a tab: the other tab */
    toggleTab: () => selectMainTab(useMainTab.getState().tab === 'home' ? 'accounts' : 'home'),
    /** the base currency (new-account sheet preselection) */
    currency,
    addMenuVisible,
    setAddMenuVisible,
    accountSheetVisible,
    setAccountSheetVisible,
    createAccount: (data: CreateAccountData) => runAction('main create account', createAccount(data)),
  };
}
