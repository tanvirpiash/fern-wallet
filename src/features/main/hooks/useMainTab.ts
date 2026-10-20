/**
 * The selected main tab (Kotlin `IvyWalletCtx.mainTab` / `selectMainTab`): app-session state, so a remounted main
 * screen keeps its tab. Home selects the Accounts tab too (customer journey "adjust balance", balance tap without
 * transactions).
 */
import { create } from 'zustand';

export type MainTab = 'home' | 'accounts';

export const useMainTab = create<{ readonly tab: MainTab }>(() => ({ tab: 'home' }));

export function selectMainTab(tab: MainTab): void {
  useMainTab.setState({ tab });
}

/**
 * Kotlin `MainViewModel` back handler: back on the Accounts tab goes to Home (`true` = handled); on Home it isn't
 * handled (the app exits).
 */
export function onMainBackPressed(): boolean {
  if (useMainTab.getState().tab === 'accounts') {
    selectMainTab('home');
    return true;
  }
  return false;
}
