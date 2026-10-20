import { t } from '@ivy/core/i18n';

export function determineBudgetType(categoriesCount: number): string {
  switch (categoriesCount) {
    case 0:
      return t('total_budget');
    case 1:
      return t('category_budget');
    default:
      return t('multi_category_budget', categoriesCount.toString());
  }
}
