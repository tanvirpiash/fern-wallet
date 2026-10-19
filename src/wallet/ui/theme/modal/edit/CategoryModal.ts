// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import type { Category } from '@ivy/data/model/Category';
import { UUID } from '@ivy/kotlin/UUID';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface CategoryModalData {
  readonly category: Category | null;
  readonly id: UUID;
  readonly autoFocusKeyboard: boolean;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function CategoryModalData(
  p: Omit<CategoryModalData, 'id' | 'autoFocusKeyboard'> & { id?: UUID; autoFocusKeyboard?: boolean },
): CategoryModalData {
  return { id: UUID.randomUUID(), autoFocusKeyboard: true, ...p };
}
