import { binding, type Injectable } from '@ivy/di/Hilt';
import { IvyCoreBindingsModule } from '../di/IvyCoreBindingsModule';
import type { BoolFeature } from './BoolFeature';

export interface Features {
  readonly sortCategoriesAscending: BoolFeature;
  readonly compactAccountsMode: BoolFeature;
  readonly compactCategoriesMode: BoolFeature;
  readonly showTitleSuggestions: BoolFeature;
  readonly showCategorySearchBar: BoolFeature;
  readonly hideTotalBalance: BoolFeature;
  readonly showDecimalNumber: BoolFeature;
  readonly standardKeypadLayout: BoolFeature;
  readonly showAccountColorsInTransactions: BoolFeature;

  readonly allFeatures: readonly BoolFeature[];
}

export const Features: Injectable<Features> = binding<Features>(
  'com.ivy.domain.features.Features',
  () => IvyCoreBindingsModule.bindFeatures,
);
