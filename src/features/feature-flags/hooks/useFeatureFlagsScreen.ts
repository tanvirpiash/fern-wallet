/**
 * Feature flags screen state: the switchable flags grouped by their group (groups sorted by name, a flag without a
 * group under "Undefined"), each with its current value; tapping one flips it.
 */
import { useSyncExternalStore } from 'react';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { ALL_FEATURE_FLAGS, isFeatureEnabledIn, toggleFeature, type FeatureFlag } from '../data/featureFlags';

export interface FeatureToggle {
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly enabled: boolean;
}

export interface FeatureSection {
  readonly name: string;
  readonly features: readonly FeatureToggle[];
}

/** Kotlin `FeaturesViewModel.getFeatures()` (header + toggles per group). */
export function featureSections(
  flags: readonly FeatureFlag[],
  isEnabled: (flag: FeatureFlag) => boolean,
): FeatureSection[] {
  const groups = Array.from(new Set(flags.map((it) => it.group))).sort((a, b) =>
    // Kotlin `compareBy { it?.name }`: null first
    a === b ? 0 : a == null ? -1 : b == null ? 1 : a < b ? -1 : 1,
  );
  return groups.map((group) => ({
    name: group ?? 'Undefined',
    features: flags
      .filter((it) => it.group === group)
      .map((it) => ({ key: it.key, name: it.name ?? it.key, description: it.description, enabled: isEnabled(it) })),
  }));
}

export function useFeatureFlagsScreen() {
  // the sections come from the store's values (a new object after each change): React Compiler memoizes them on
  // these values — read through `isFeatureEnabled` instead, they were worked out once and a toggle didn't show until
  // the screen was opened again
  const values = useSyncExternalStore(appDataStore.subscribe, appDataStore.snapshot);
  return {
    sections: featureSections(ALL_FEATURE_FLAGS, (flag) => isFeatureEnabledIn(values, flag)),
    toggle: toggleFeature,
  };
}
