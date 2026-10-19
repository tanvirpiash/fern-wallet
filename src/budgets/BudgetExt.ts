import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { R } from '@ivy/R';

export function determineBudgetType(categoriesCount: number): string {
  switch (categoriesCount) {
    case 0:
      return stringRes(R.string.total_budget);
    case 1:
      return stringRes(R.string.category_budget);
    default:
      return stringRes(R.string.multi_category_budget, categoriesCount.toString());
  }
}
