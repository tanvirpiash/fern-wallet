/** Reads a feature flag and re-renders when it changes. */
import { useSyncExternalStore } from 'react';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { isFeatureEnabled, type FeatureFlag } from '../data/featureFlags';

export function useFeature(flag: FeatureFlag): boolean {
  return useSyncExternalStore(appDataStore.subscribe, () => isFeatureEnabled(flag));
}
