import type { Category } from '@ivy/data/model/Category';

// @Immutable
export interface SelectedCategory {
  readonly category: Category; // null - Unspecified
}

export function SelectedCategory(p: SelectedCategory): SelectedCategory {
  return p;
}
