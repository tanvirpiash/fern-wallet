/**
 * The Categories screen's settings: the sort order and the two feature flags of the Features screen (Kotlin
 * `Features.compactCategoriesMode` / `showCategorySearchBar`, stored in the data store as `feature_<key>`).
 */
import { appDataStore } from '@fern/core/storage/jsonStore';
import { readSortOrder, type SortOrder } from './sortOrder';

export interface CategoriesDisplaySettings {
  readonly sortOrder: SortOrder;
  readonly compactCategoriesModeEnabled: boolean;
  readonly showCategorySearchBar: boolean;
}

function feature(key: string, defaultValue: boolean): boolean {
  return appDataStore.get<boolean>(`feature_${key}`) ?? defaultValue;
}

export function readCategoriesDisplaySettings(): CategoriesDisplaySettings {
  return {
    sortOrder: readSortOrder(),
    compactCategoriesModeEnabled: feature('compact_category_ui', false),
    showCategorySearchBar: feature('search_categories', true),
  };
}
