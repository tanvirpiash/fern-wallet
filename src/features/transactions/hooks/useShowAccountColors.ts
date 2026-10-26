/**
 * The "Colorful account labels" feature flag (Kotlin `Features.showAccountColorsInTransactions`, data store key
 * `feature_show_account_color`, default off) — live, like `BoolFeature.asEnabledState()`.
 */
import { useSyncExternalStore } from 'react';
import { appDataStore } from '@fern/core/storage/jsonStore';

const SHOW_ACCOUNT_COLORS = 'feature_show_account_color';

const read = (): boolean => appDataStore.get<boolean>(SHOW_ACCOUNT_COLORS) ?? false;

export function useShowAccountColors(): boolean {
  return useSyncExternalStore(appDataStore.subscribe, read);
}
