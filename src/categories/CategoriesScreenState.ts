import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { SortOrder } from '@ivy/wallet/domain/data/SortOrder';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import type { CategoryData } from './CategoryData';

export interface CategoriesScreenState {
  readonly baseCurrency: string;
  readonly categories: ImmutableList<CategoryData>;
  readonly reorderModalVisible: boolean;
  readonly categoryModalData: CategoryModalData | null;
  readonly sortModalVisible: boolean;
  readonly sortOrderItems: ImmutableList<SortOrder>;
  readonly sortOrder: SortOrder;
  readonly compactCategoriesModeEnabled: boolean;
  readonly showCategorySearchBar: boolean;
}

export function CategoriesScreenState(
  p: Pick<CategoriesScreenState, 'compactCategoriesModeEnabled' | 'showCategorySearchBar'> &
    Partial<Omit<CategoriesScreenState, 'compactCategoriesModeEnabled' | 'showCategorySearchBar'>>,
): CategoriesScreenState {
  return {
    baseCurrency: '',
    categories: persistentListOf(),
    reorderModalVisible: false,
    categoryModalData: null,
    sortModalVisible: false,
    sortOrderItems: toImmutableList(SortOrder.values()),
    sortOrder: SortOrder.DEFAULT,
    ...p,
  };
}
