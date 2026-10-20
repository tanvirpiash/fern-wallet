import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Context } from '@ivy/android/content/Context';
import { appDataStore } from '@ivy/core/storage/jsonStore';
import { IvyFeatures } from '@ivy/domain/features/IvyFeatures';
import { featureSections } from '../hooks/useFeatureFlagsScreen';
import {
  ALL_FEATURE_FLAGS,
  FeatureFlags,
  FeatureGroup,
  isFeatureEnabled,
  setFeatureEnabled,
  toggleFeature,
} from './featureFlags';

describe('feature flags', () => {
  beforeEach(() => {
    appDataStore.replace({});
  });

  it('reads the default until set; stores `feature_<key>` booleans', () => {
    expect(isFeatureEnabled(FeatureFlags.showTitleSuggestions)).toBe(true);
    expect(isFeatureEnabled(FeatureFlags.compactAccountsMode)).toBe(false);

    setFeatureEnabled(FeatureFlags.showTitleSuggestions, false);
    setFeatureEnabled(FeatureFlags.compactAccountsMode, true);

    expect(appDataStore.snapshot()).toEqual({
      feature_show_title_suggestions: false,
      feature_compact_account_ui: true,
    });
    expect(isFeatureEnabled(FeatureFlags.showTitleSuggestions)).toBe(false);
    expect(isFeatureEnabled(FeatureFlags.compactAccountsMode)).toBe(true);
  });

  it('toggle flips a listed flag from its current value and ignores unknown keys', () => {
    toggleFeature('search_categories'); // default true
    expect(appDataStore.get('feature_search_categories')).toBe(false);
    toggleFeature('search_categories');
    expect(appDataStore.get('feature_search_categories')).toBe(true);

    toggleFeature('show_decimal_number'); // not listed (Kotlin: commented out of allFeatures)
    toggleFeature('nope');
    expect(Object.keys(appDataStore.snapshot())).toEqual(['feature_search_categories']);
  });

  it('screen sections: groups sorted by name, flags in list order, null group first as "Undefined"', () => {
    setFeatureEnabled(FeatureFlags.hideTotalBalance, true);
    const sections = featureSections(ALL_FEATURE_FLAGS, isFeatureEnabled);
    expect(sections.map((s) => [s.name, s.features.map((f) => f.key)])).toEqual([
      ['Account', ['compact_account_ui', 'hide_total_balance']],
      ['Category', ['sort_categories_ascending', 'compact_category_ui', 'search_categories']],
      ['Other', ['show_title_suggestions', 'enable_standard_keypad_layout', 'show_account_color']],
    ]);
    expect(sections[0]!.features[1]).toEqual({
      key: 'hide_total_balance',
      name: 'Hide account total balance',
      description: 'Hide total balance summary on the Accounts screen',
      enabled: true,
    });

    const ungrouped = { key: 'x', group: null, name: null, description: null, defaultValue: false };
    const other = { ...ungrouped, key: 'y', group: FeatureGroup.Other };
    expect(featureSections([other, ungrouped], () => false).map((s) => [s.name, s.features[0]!.name])).toEqual([
      ['Undefined', 'x'],
      ['Other', 'y'],
    ]);
  });

  it('the legacy `Features` adapter reads the same store', async () => {
    const features = new IvyFeatures();
    const context = {} as Context;
    expect(await Effect.runPromise(features.sortCategoriesAscending.isEnabled(context))).toBe(false);
    appDataStore.update({ feature_sort_categories_ascending: true });
    expect(await Effect.runPromise(features.sortCategoriesAscending.isEnabled(context))).toBe(true);
    expect(await Effect.runPromise(features.showDecimalNumber.isEnabled(context))).toBe(true);
  });
});
