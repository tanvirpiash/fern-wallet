/**
 * The Categories screen list (Kotlin `CategoriesViewModel`): each category with this month's income/expenses, sorted
 * by the chosen `SortOrder` and filtered by the search.
 */
import * as Result from 'effect/Result';
import type { Category as DomainCategory } from '@ivy/data/model/Category';
import { CategoryMapper } from '@ivy/data/repository/mapper/CategoryMapper';
import type { Category } from '../data/categories';
import { SortOrder } from './sortOrder';

export type { DomainCategory };

/** A category with its numbers for the current month (base currency). */
export interface CategoryData {
  readonly category: DomainCategory;
  readonly monthlyBalance: number;
  readonly monthlyExpenses: number;
  readonly monthlyIncome: number;
}

const mapper = new CategoryMapper();

/**
 * The domain category the Fern components show, or null for a row the app doesn't list (deleted or blank name —
 * like the Kotlin `CategoryRepository`).
 */
export function toDomainCategory(row: Category): DomainCategory | null {
  return Result.getOrNull(mapper.toDomain(row));
}

/** The categories the app lists, in `orderNum` order (Kotlin `CategoryRepository.findAll()`). */
export function domainCategories(rows: readonly Category[]): DomainCategory[] {
  return rows
    .map(toDomainCategory)
    .filter((it) => it != null)
    .sort((a, b) => a.orderNum - b.orderNum);
}

/** `sortList`: the list in `sortOrder`. Every sort is stable. */
export function sortCategories(categoryData: readonly CategoryData[], sortOrder: SortOrder): CategoryData[] {
  const list = [...categoryData];
  switch (sortOrder.name) {
    case 'DEFAULT':
      return list.sort((a, b) => compare(a.category.orderNum, b.category.orderNum));
    case 'BALANCE_AMOUNT': {
      // descending balance, then the zero balances (|balance| < 1, Kotlin `toInt() != 0`) moved to the end
      const sorted = list.sort((a, b) => compare(b.monthlyBalance, a.monthlyBalance));
      const nonZero = sorted.filter((it) => Math.abs(it.monthlyBalance) >= 1);
      const zero = sorted.filter((it) => !(Math.abs(it.monthlyBalance) >= 1));
      return [...nonZero, ...zero];
    }
    case 'ALPHABETICAL':
      // case-sensitive, by UTF-16 code units (Kotlin `String.compareTo`)
      return list.sort((a, b) => compare(a.category.name.value, b.category.name.value));
    case 'EXPENSES':
      return list.sort((a, b) => compare(b.monthlyExpenses, a.monthlyExpenses));
  }
}

function compare<T extends number | string>(a: T, b: T): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The search filter. Kotlin quirk kept: it matches `name.toString()` of the `NotBlankTrimmedString` value class,
 * i.e. "NotBlankTrimmedString(value=<name>)" — so e.g. "value" matches every category.
 */
export function searchCategories(categoryData: readonly CategoryData[], query: string): CategoryData[] {
  const search = query.toLowerCase().trim();
  return categoryData.filter((it) =>
    `NotBlankTrimmedString(value=${it.category.name.value})`.toLowerCase().includes(search),
  );
}

export function withNewOrderNum(self: CategoryData, newOrderNum: number): CategoryData {
  return { ...self, category: { ...self.category, orderNum: newOrderNum } };
}

/**
 * The list after `reordered` (a subset in its new order) got the order numbers 0, 1, 2… — what the database holds
 * after a `DEFAULT` reorder. Categories outside the subset keep theirs.
 */
export function applyNewOrder(all: readonly CategoryData[], reordered: readonly CategoryData[]): CategoryData[] {
  const orderNums = new Map(reordered.map((it, index) => [it.category.id.value, index]));
  return all.map((it) => {
    const orderNum = orderNums.get(it.category.id.value);
    return orderNum != null ? withNewOrderNum(it, orderNum) : it;
  });
}
