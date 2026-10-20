import { afterEach, describe, expect, it } from 'vitest';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import type { Category } from '../data/categories';
import { reorderCategories } from './categoryActions';
import {
  applyNewOrder,
  domainCategories,
  searchCategories,
  sortCategories,
  toDomainCategory,
  withNewOrderNum,
  type CategoryData,
} from './categoryList';
import { readSortOrder, saveSortOrder, SORT_ORDERS, SortOrder, sortOrderFrom } from './sortOrder';

const row = (id: string, name: string, orderNum: number, overrides: Partial<Category> = {}): Category => ({
  name,
  color: 0xff00ff00 | 0,
  icon: 'food',
  orderNum,
  isSynced: false,
  isDeleted: false,
  id,
  ...overrides,
});

function data(name: string, orderNum: number, balance = 0, expenses = 0): CategoryData {
  const category = toDomainCategory(row(name, name, orderNum));
  if (category == null) throw new Error('invalid category');
  return { category, monthlyBalance: balance, monthlyIncome: balance + expenses, monthlyExpenses: expenses };
}

const names = (list: readonly CategoryData[]) => list.map((it) => it.category.name.value);

describe('categories list (CategoriesViewModel)', () => {
  it('lists valid categories by orderNum, trimmed, without blank names', () => {
    const list = domainCategories([row('a', '  Food ', 2), row('b', '   ', 0), row('c', 'Car', 1)]);
    expect(list.map((it) => [it.id.value, it.name.value, it.orderNum])).toEqual([
      ['c', 'Car', 1],
      ['a', 'Food', 2],
    ]);
    expect(toDomainCategory(row('d', 'Gone', 0, { isDeleted: true }))).toBeNull();
  });

  it('sorts by each SortOrder (stable)', () => {
    const list = [data('b', 2, 0.5, 10), data('A', 1, -50, 50), data('c', 0, 200, 0), data('a', 3, 0, 10)];
    expect(names(sortCategories(list, SortOrder.DEFAULT))).toEqual(['c', 'A', 'b', 'a']);
    // descending balance; |balance| < 1 counts as zero and goes last
    expect(names(sortCategories(list, SortOrder.BALANCE_AMOUNT))).toEqual(['c', 'A', 'b', 'a']);
    expect(names(sortCategories([data('z', 0, 0.9), data('y', 1, -2)], SortOrder.BALANCE_AMOUNT))).toEqual(['y', 'z']);
    // case-sensitive: upper case before lower case
    expect(names(sortCategories(list, SortOrder.ALPHABETICAL))).toEqual(['A', 'a', 'b', 'c']);
    // ties keep their order
    expect(names(sortCategories(list, SortOrder.EXPENSES))).toEqual(['A', 'b', 'a', 'c']);
  });

  it('search matches the Kotlin value-class toString (quirk)', () => {
    const list = [data('Food', 0), data('Car', 1)];
    expect(names(searchCategories(list, ''))).toEqual(['Food', 'Car']);
    expect(names(searchCategories(list, ' fo '))).toEqual(['Food']);
    expect(names(searchCategories(list, 'value'))).toEqual(['Food', 'Car']);
    expect(names(searchCategories(list, 'NotBlank'))).toEqual(['Food', 'Car']);
    expect(names(searchCategories(list, 'xyz'))).toEqual([]);
  });

  it('applyNewOrder renumbers only the reordered categories', () => {
    const all = [data('a', 0), data('b', 1), data('c', 2)];
    const reordered = [all[2]!, all[0]!];
    const result = applyNewOrder(all, reordered);
    expect(result.map((it) => [it.category.name.value, it.category.orderNum])).toEqual([
      ['a', 1],
      ['b', 1],
      ['c', 0],
    ]);
    expect(withNewOrderNum(all[0]!, 7).category.orderNum).toBe(7);
  });
});

describe('SortOrder', () => {
  afterEach(() => prefs.remove(PrefKey.categorySortOrder));

  it('maps order numbers, unknown → DEFAULT', () => {
    expect(SORT_ORDERS.map((it) => it.orderNum)).toEqual([0, 1, 2, 3]);
    expect(sortOrderFrom(3)).toBe(SortOrder.ALPHABETICAL);
    expect(sortOrderFrom(9)).toBe(SortOrder.DEFAULT);
  });

  it('is stored as its orderNum in the categorySortOrder pref', () => {
    expect(readSortOrder()).toBe(SortOrder.DEFAULT);
    saveSortOrder(SortOrder.EXPENSES);
    expect(prefs.getInt(PrefKey.categorySortOrder, -1)).toBe(2);
    expect(readSortOrder()).toBe(SortOrder.EXPENSES);
  });

  it('sorting by a non-default order only remembers it (no category writes)', async () => {
    const sorted = await reorderCategories([data('a', 0, 0, 1), data('b', 1, 0, 5)], SortOrder.EXPENSES);
    expect(names(sorted)).toEqual(['b', 'a']);
    expect(readSortOrder()).toBe(SortOrder.EXPENSES);
  });
});
