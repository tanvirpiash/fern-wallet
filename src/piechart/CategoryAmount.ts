import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { Category } from '@ivy/data/model/Category';

// @Immutable
export interface CategoryAmount {
  readonly category: Category | null;
  readonly amount: number;
  readonly associatedTransactions: readonly Transaction[];
  readonly isCategoryUnspecified: boolean;
}

export function CategoryAmount(
  p: Omit<CategoryAmount, 'associatedTransactions' | 'isCategoryUnspecified'> & {
    associatedTransactions?: readonly Transaction[];
    isCategoryUnspecified?: boolean;
  },
): CategoryAmount {
  return { associatedTransactions: [], isCategoryUnspecified: false, ...p };
}
