import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { BoolFeature } from './BoolFeature';
import { FeatureGroup } from './FeatureGroup';
import type { Features } from './Features';

/** @Singleton */
export class IvyFeatures implements Features {
  static readonly Tag = Context.Service<IvyFeatures>('com.ivy.domain.features.IvyFeatures');
  static readonly layer: Layer.Layer<IvyFeatures> = injectable(
    IvyFeatures.Tag,
    () => [] as const,
    () => new IvyFeatures(),
  );

  readonly sortCategoriesAscending = new BoolFeature({
    key: 'sort_categories_ascending',
    group: FeatureGroup.Category,
    name: 'Sort categories list',
    description: 'Show categories in ascending order (A-Z) on the transaction entry screen',
    defaultValue: false,
  });

  readonly compactAccountsMode = new BoolFeature({
    key: 'compact_account_ui',
    group: FeatureGroup.Account,
    name: 'Compact account cards',
    description: 'Make the Accounts tab UI more compact and dense',
    defaultValue: false,
  });

  readonly compactCategoriesMode = new BoolFeature({
    key: 'compact_category_ui',
    group: FeatureGroup.Category,
    name: 'Compact category cards',
    description: 'Simplified design of the Categories screen',
    defaultValue: false,
  });

  readonly showTitleSuggestions = new BoolFeature({
    key: 'show_title_suggestions',
    group: FeatureGroup.Other,
    name: 'Show previous title suggestions',
    description: 'Suggest past transaction titles when creating a new entry',
    defaultValue: true,
  });

  readonly showCategorySearchBar = new BoolFeature({
    key: 'search_categories',
    group: FeatureGroup.Category,
    name: 'Search within categories',
    description: 'Display a search bar on the Categories screen',
    defaultValue: true,
  });

  readonly hideTotalBalance = new BoolFeature({
    key: 'hide_total_balance',
    group: FeatureGroup.Account,
    name: 'Hide account total balance',
    description: 'Hide total balance summary on the Accounts screen',
    defaultValue: false,
  });

  readonly showDecimalNumber = new BoolFeature({
    key: 'show_decimal_number',
    group: FeatureGroup.Other,
    name: 'Show values with decimals',
    description: 'Include the decimal part in amounts',
    defaultValue: true,
  });

  readonly standardKeypadLayout = new BoolFeature({
    key: 'enable_standard_keypad_layout',
    group: FeatureGroup.Other,
    name: 'Standard keypad layout',
    description: 'Replace numeric keypad with standard phone layout',
    defaultValue: false,
  });

  readonly showAccountColorsInTransactions = new BoolFeature({
    key: 'show_account_color',
    group: FeatureGroup.Other,
    name: 'Colorful account labels',
    description: 'Display account-specific colors in transactions',
    defaultValue: false,
  });

  get allFeatures(): readonly BoolFeature[] {
    return [
      this.sortCategoriesAscending,
      this.compactAccountsMode,
      this.compactCategoriesMode,
      this.showTitleSuggestions,
      this.showCategorySearchBar,
      this.hideTotalBalance,
      this.standardKeypadLayout,
      this.showAccountColorsInTransactions,
      /* will be uncommented when this functionality
       * will be available across the application in up-coming PRs
      showDecimalNumber
       */
    ];
  }
}
