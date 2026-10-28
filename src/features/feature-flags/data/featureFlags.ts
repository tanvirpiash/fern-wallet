/**
 * Feature flags ("Advanced features" in Settings): on/off switches kept in the app data store as `feature_<key>`
 * booleans (same keys as the Kotlin app's `BoolFeature` / feature data-store keys). A flag that was never set
 * reads as its default.
 *
 *   isFeatureEnabled(FeatureFlags.compactAccountsMode)          setFeatureEnabled(FeatureFlags.hideTotalBalance, true)
 *   const compact = useFeature(FeatureFlags.compactAccountsMode)   // hooks/useFeature.ts
 */
import { appDataStore, type JsonValues } from '@fern/core/storage/jsonStore';

export enum FeatureGroup {
  Category = 'Category',
  Account = 'Account',
  Other = 'Other',
}

export interface FeatureFlag {
  readonly key: string;
  readonly group: FeatureGroup | null;
  readonly name: string | null;
  readonly description: string | null;
  readonly defaultValue: boolean;
}

/** The Kotlin feature flags. */
export const FeatureFlags = {
  sortCategoriesAscending: {
    key: 'sort_categories_ascending',
    group: FeatureGroup.Category,
    name: 'Sort categories list',
    description: 'Show categories in ascending order (A-Z) on the transaction entry screen',
    defaultValue: false,
  },
  compactAccountsMode: {
    key: 'compact_account_ui',
    group: FeatureGroup.Account,
    name: 'Compact account cards',
    description: 'Make the Accounts tab UI more compact and dense',
    defaultValue: false,
  },
  compactCategoriesMode: {
    key: 'compact_category_ui',
    group: FeatureGroup.Category,
    name: 'Compact category cards',
    description: 'Simplified design of the Categories screen',
    defaultValue: false,
  },
  showTitleSuggestions: {
    key: 'show_title_suggestions',
    group: FeatureGroup.Other,
    name: 'Show previous title suggestions',
    description: 'Suggest past transaction titles when creating a new entry',
    defaultValue: true,
  },
  showCategorySearchBar: {
    key: 'search_categories',
    group: FeatureGroup.Category,
    name: 'Search within categories',
    description: 'Display a search bar on the Categories screen',
    defaultValue: true,
  },
  hideTotalBalance: {
    key: 'hide_total_balance',
    group: FeatureGroup.Account,
    name: 'Hide account total balance',
    description: 'Hide total balance summary on the Accounts screen',
    defaultValue: false,
  },
  showDecimalNumber: {
    key: 'show_decimal_number',
    group: FeatureGroup.Other,
    name: 'Show values with decimals',
    description: 'Include the decimal part in amounts',
    defaultValue: true,
  },
  standardKeypadLayout: {
    key: 'enable_standard_keypad_layout',
    group: FeatureGroup.Other,
    name: 'Standard keypad layout',
    description: 'Replace numeric keypad with standard phone layout',
    defaultValue: false,
  },
  showAccountColorsInTransactions: {
    key: 'show_account_color',
    group: FeatureGroup.Other,
    name: 'Colorful account labels',
    description: 'Display account-specific colors in transactions',
    defaultValue: false,
  },
} as const satisfies Record<string, FeatureFlag>;

/**
 * The flags the user can switch (the Kotlin `allFeatures` list, same order). `showDecimalNumber` isn't listed
 * (Kotlin: "will be uncommented when this functionality will be available across the application").
 */
export const ALL_FEATURE_FLAGS: readonly FeatureFlag[] = [
  FeatureFlags.sortCategoriesAscending,
  FeatureFlags.compactAccountsMode,
  FeatureFlags.compactCategoriesMode,
  FeatureFlags.showTitleSuggestions,
  FeatureFlags.showCategorySearchBar,
  FeatureFlags.hideTotalBalance,
  FeatureFlags.standardKeypadLayout,
  FeatureFlags.showAccountColorsInTransactions,
];

/** The data store key of `flag`. */
export function featureStoreKey(flag: FeatureFlag): string {
  return `feature_${flag.key}`;
}

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return isFeatureEnabledIn(appDataStore.snapshot(), flag);
}

/** `isFeatureEnabled` in the data store values `values` (a `useSyncExternalStore` snapshot). */
export function isFeatureEnabledIn(values: JsonValues, flag: FeatureFlag): boolean {
  return (values[featureStoreKey(flag)] as boolean | null | undefined) ?? flag.defaultValue;
}

export function setFeatureEnabled(flag: FeatureFlag, enabled: boolean): void {
  appDataStore.update({ [featureStoreKey(flag)]: enabled });
}

/** Flips the listed flag with `key` (unknown keys are ignored). */
export function toggleFeature(key: string): void {
  const flag = ALL_FEATURE_FLAGS.find((it) => it.key === key);
  if (flag != null) setFeatureEnabled(flag, !isFeatureEnabled(flag));
}
