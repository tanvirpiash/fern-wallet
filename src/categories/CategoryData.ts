import type { Category } from '@ivy/data/model/Category';
import type { Reorderable } from '@ivy/wallet/domain/data/Reorderable';

/**
 * NOTE(port): `Reorderable` is polymorphic (used generically by `ReorderModal`), so besides the exported
 * `getItemOrderNum(self)` / `withNewOrderNum(self, n)` functions the factory also attaches them as methods.
 * They use `this`, so `{ ...categoryData, … }` copies keep working.
 */
export interface CategoryData extends Reorderable {
  readonly category: Category;
  readonly monthlyBalance: number;
  readonly monthlyExpenses: number;
  readonly monthlyIncome: number;

  getItemOrderNum(): number;
  withNewOrderNum(newOrderNum: number): CategoryData;
}

const methods = {
  getItemOrderNum(this: CategoryData): number {
    return getItemOrderNum(this);
  },
  withNewOrderNum(this: CategoryData, newOrderNum: number): CategoryData {
    return withNewOrderNum(this, newOrderNum);
  },
};

export function CategoryData(p: Omit<CategoryData, 'getItemOrderNum' | 'withNewOrderNum'>): CategoryData {
  return { ...p, getItemOrderNum: methods.getItemOrderNum, withNewOrderNum: methods.withNewOrderNum };
}

export function getItemOrderNum(self: CategoryData): number {
  return self.category.orderNum;
}

export function withNewOrderNum(self: CategoryData, newOrderNum: number): CategoryData {
  return {
    ...self,
    category: {
      ...self.category,
      orderNum: newOrderNum,
    },
  };
}
