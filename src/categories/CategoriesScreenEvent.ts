import { SortOrder } from '@ivy/wallet/domain/data/SortOrder';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import type { CategoryData } from './CategoryData';

export type CategoriesScreenEvent =
  | CategoriesScreenEvent.OnReorder
  | CategoriesScreenEvent.OnCreateCategory
  | CategoriesScreenEvent.OnReorderModalVisible
  | CategoriesScreenEvent.OnSortOrderModalVisible
  | CategoriesScreenEvent.OnCategoryModalVisible
  | CategoriesScreenEvent.OnSearchQueryUpdate;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CategoriesScreenEvent {
  export interface OnReorder {
    readonly _tag: 'OnReorder';
    readonly newOrder: readonly CategoryData[];
    readonly sortOrder: SortOrder;
  }
  export function OnReorder(p: Omit<OnReorder, '_tag' | 'sortOrder'> & { sortOrder?: SortOrder }): OnReorder {
    return { _tag: 'OnReorder', sortOrder: SortOrder.DEFAULT, ...p };
  }

  export interface OnCreateCategory {
    readonly _tag: 'OnCreateCategory';
    readonly createCategoryData: CreateCategoryData;
  }
  export function OnCreateCategory(p: Omit<OnCreateCategory, '_tag'>): OnCreateCategory {
    return { _tag: 'OnCreateCategory', ...p };
  }

  export interface OnReorderModalVisible {
    readonly _tag: 'OnReorderModalVisible';
    readonly visible: boolean;
  }
  export function OnReorderModalVisible(p: Omit<OnReorderModalVisible, '_tag'>): OnReorderModalVisible {
    return { _tag: 'OnReorderModalVisible', ...p };
  }

  export interface OnSortOrderModalVisible {
    readonly _tag: 'OnSortOrderModalVisible';
    readonly visible: boolean;
  }
  export function OnSortOrderModalVisible(p: Omit<OnSortOrderModalVisible, '_tag'>): OnSortOrderModalVisible {
    return { _tag: 'OnSortOrderModalVisible', ...p };
  }

  export interface OnCategoryModalVisible {
    readonly _tag: 'OnCategoryModalVisible';
    readonly categoryModalData: CategoryModalData | null;
  }
  export function OnCategoryModalVisible(p: Omit<OnCategoryModalVisible, '_tag'>): OnCategoryModalVisible {
    return { _tag: 'OnCategoryModalVisible', ...p };
  }

  export interface OnSearchQueryUpdate {
    readonly _tag: 'OnSearchQueryUpdate';
    readonly queryString: string;
  }
  export function OnSearchQueryUpdate(p: Omit<OnSearchQueryUpdate, '_tag'>): OnSearchQueryUpdate {
    return { _tag: 'OnSearchQueryUpdate', ...p };
  }
}
