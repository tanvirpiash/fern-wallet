/**
 * Categories screen state: the categories with this month's numbers, sorted by the saved sort order and filtered by
 * the search; the reorder / sort / create sheets; actions to reorder, sort and create.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { useState } from 'react';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { CATEGORIES_TABLE } from '../data/categories';
import { createCategory, reorderCategories, type CreateCategoryData } from '../logic/categoryActions';
import {
  applyNewOrder,
  searchCategories,
  sortCategories,
  withNewOrderNum,
  type CategoryData,
} from '../logic/categoryList';
import { readCategoriesDisplaySettings, type CategoriesDisplaySettings } from '../logic/displaySettings';
import { loadCategoriesWithStats, type CategoriesWithStats } from '../logic/loadCategories';
import { SORT_ORDERS, SortOrder } from '../logic/sortOrder';
import { PrefKey } from '@fern/core/storage/prefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const CATEGORIES_SETTINGS: readonly string[] = [PrefKey.startDateOfMonth];
/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const CATEGORIES_DISPLAY_SETTINGS: readonly string[] = [
  PrefKey.categorySortOrder,
  'feature_compact_category_ui',
  'feature_search_categories',
];

const CATEGORIES_KEY = ['categoriesWithStats'] as const;
const DISPLAY_KEY = ['categoriesDisplaySettings'] as const;

export function useCategoriesScreen() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [reorderModalVisible, setReorderModalVisible] = useState(false);
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);

  const data = useScreenQuery({
    queryKey: CATEGORIES_KEY,
    meta: {
      tables: [CATEGORIES_TABLE, ACCOUNTS_TABLE, TRANSACTIONS_TABLE, SETTINGS_TABLE, RATES_IN_USE_TABLE],
      // this month starts on the "start day of month" setting
      settings: CATEGORIES_SETTINGS,
    },
    queryFn: loadCategoriesWithStats,
  }).data;
  const display =
    useScreenQuery({
      queryKey: DISPLAY_KEY,
      meta: { settings: CATEGORIES_DISPLAY_SETTINGS },
      queryFn: async () => readCategoriesDisplaySettings(),
    }).data ?? null;

  const sortOrder = display?.sortOrder ?? SortOrder.DEFAULT;
  const categories = searchCategories(sortCategories(data?.categories ?? [], sortOrder), searchQuery);

  /** Shows the outcome right away; the queries refetch after the writes. */
  const showOrder = (newOrder: readonly CategoryData[], newSortOrder: SortOrder): void => {
    if (newSortOrder.name === 'DEFAULT') {
      queryClient.setQueryData<CategoriesWithStats>(CATEGORIES_KEY, (old) =>
        old != null ? { ...old, categories: applyNewOrder(old.categories, newOrder) } : old,
      );
    }
    queryClient.setQueryData<CategoriesDisplaySettings>(DISPLAY_KEY, (old) =>
      old != null ? { ...old, sortOrder: newSortOrder } : old,
    );
  };

  const reorder = async (newOrder: readonly CategoryData[], newSortOrder: SortOrder): Promise<void> => {
    showOrder(sortCategories(newOrder, newSortOrder), newSortOrder);
    try {
      await reorderCategories(newOrder, newSortOrder);
    } catch (e) {
      // the order shown ahead of the write wasn't saved: back to what is stored
      void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      void queryClient.invalidateQueries({ queryKey: DISPLAY_KEY });
      throw e;
    }
  };

  return {
    /** null while loading */
    baseCurrency: data?.baseCurrency ?? null,
    loading: data == null,
    /** currencies left out of this month's numbers (no exchange rate) */
    missingCurrencies: data?.missingCurrencies ?? [],
    categories,
    searchQuery,
    setSearchQuery,
    compactCategoriesModeEnabled: display?.compactCategoriesModeEnabled ?? false,
    showCategorySearchBar: display?.showCategorySearchBar ?? true,

    sortOrder,
    sortOrderItems: SORT_ORDERS,
    sortModalVisible,
    setSortModalVisible,
    /** Kotlin: the shown (search-filtered) list is re-sorted and the order saved. */
    sortBy: (newSortOrder: SortOrder) => reorder(categories, newSortOrder),

    reorderModalVisible,
    setReorderModalVisible,
    /** The reorder sheet's result: its positions become the order numbers. */
    saveOrder: (items: readonly CategoryData[]) =>
      reorder(
        items.map((it, index) => withNewOrderNum(it, index)),
        SortOrder.DEFAULT,
      ),

    categoryModalVisible,
    setCategoryModalVisible,
    createCategory: (data: CreateCategoryData) => createCategory(data),
  };
}
