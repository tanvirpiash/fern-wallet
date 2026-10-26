/**
 * How the Categories screen orders its list (Kotlin `SortOrder`). The chosen order is stored as its `orderNum` in the
 * `categorySortOrder` setting; unknown numbers fall back to `DEFAULT`.
 */
import { PrefKey, prefs } from '@fern/core/storage/prefs';

export interface SortOrder {
  readonly name: 'DEFAULT' | 'BALANCE_AMOUNT' | 'EXPENSES' | 'ALPHABETICAL';
  readonly orderNum: number;
  readonly displayName: string;
}

export const SortOrder = {
  DEFAULT: { name: 'DEFAULT', orderNum: 0, displayName: 'Default' },
  BALANCE_AMOUNT: { name: 'BALANCE_AMOUNT', orderNum: 1, displayName: 'Balance Amount' },
  EXPENSES: { name: 'EXPENSES', orderNum: 2, displayName: 'Expenses' },
  ALPHABETICAL: { name: 'ALPHABETICAL', orderNum: 3, displayName: 'Alphabetical' },
} as const satisfies Record<SortOrder['name'], SortOrder>;

/** Every order, in the sort sheet's order. */
export const SORT_ORDERS: readonly SortOrder[] = [
  SortOrder.DEFAULT,
  SortOrder.BALANCE_AMOUNT,
  SortOrder.EXPENSES,
  SortOrder.ALPHABETICAL,
];

export function sortOrderFrom(orderNum: number): SortOrder {
  return SORT_ORDERS.find((it) => it.orderNum === orderNum) ?? SortOrder.DEFAULT;
}

export function readSortOrder(): SortOrder {
  return sortOrderFrom(prefs.getInt(PrefKey.categorySortOrder, SortOrder.DEFAULT.orderNum));
}

export function saveSortOrder(sortOrder: SortOrder): void {
  prefs.setInt(PrefKey.categorySortOrder, sortOrder.orderNum);
}
