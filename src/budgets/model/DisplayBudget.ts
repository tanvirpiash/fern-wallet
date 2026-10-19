import type { Budget } from '@ivy/legacy/datamodel/Budget';
import type { Reorderable } from '@ivy/wallet/domain/data/Reorderable';

/**
 * @Immutable
 *
 * NOTE(port): `Reorderable` is polymorphic (used generically by `ReorderModal`), so besides the exported
 * `getItemOrderNum(self)` / `withNewOrderNum(self, n)` functions the factory also attaches them as methods.
 * They use `this`, so `{ ...displayBudget, … }` copies keep working.
 */
export interface DisplayBudget extends Reorderable {
  readonly budget: Budget;
  readonly spentAmount: number;

  getItemOrderNum(): number;
  withNewOrderNum(newOrderNum: number): Reorderable;
}

const methods = {
  getItemOrderNum(this: DisplayBudget): number {
    return getItemOrderNum(this);
  },
  withNewOrderNum(this: DisplayBudget, newOrderNum: number): Reorderable {
    return withNewOrderNum(this, newOrderNum);
  },
};

export function DisplayBudget(p: Omit<DisplayBudget, 'getItemOrderNum' | 'withNewOrderNum'>): DisplayBudget {
  return { ...p, getItemOrderNum: methods.getItemOrderNum, withNewOrderNum: methods.withNewOrderNum };
}

export function getItemOrderNum(self: DisplayBudget): number {
  return self.budget.orderId;
}

/** NOTE(port): Kotlin declares the return type as `Reorderable`; the value is a `DisplayBudget`. */
export function withNewOrderNum(self: DisplayBudget, newOrderNum: number): DisplayBudget {
  return {
    ...self,
    budget: {
      ...self.budget,
      orderId: newOrderNum,
    },
  };
}
