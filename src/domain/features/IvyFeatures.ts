import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { BoolFeature } from './BoolFeature';
import { FeatureFlags } from '@ivy/features/feature-flags/data/featureFlags';
import type { Features } from './Features';

/** @Singleton — transitional adapter over `@ivy/features/feature-flags` (see `BoolFeature`). */
export class IvyFeatures implements Features {
  static readonly Tag = Context.Service<IvyFeatures>('com.ivy.domain.features.IvyFeatures');
  static readonly layer: Layer.Layer<IvyFeatures> = injectable(
    IvyFeatures.Tag,
    () => [] as const,
    () => new IvyFeatures(),
  );

  readonly sortCategoriesAscending = new BoolFeature(FeatureFlags.sortCategoriesAscending);
  readonly compactAccountsMode = new BoolFeature(FeatureFlags.compactAccountsMode);
  readonly compactCategoriesMode = new BoolFeature(FeatureFlags.compactCategoriesMode);
  readonly showTitleSuggestions = new BoolFeature(FeatureFlags.showTitleSuggestions);
  readonly showCategorySearchBar = new BoolFeature(FeatureFlags.showCategorySearchBar);
  readonly hideTotalBalance = new BoolFeature(FeatureFlags.hideTotalBalance);
  readonly showDecimalNumber = new BoolFeature(FeatureFlags.showDecimalNumber);
  readonly standardKeypadLayout = new BoolFeature(FeatureFlags.standardKeypadLayout);
  readonly showAccountColorsInTransactions = new BoolFeature(FeatureFlags.showAccountColorsInTransactions);
}
