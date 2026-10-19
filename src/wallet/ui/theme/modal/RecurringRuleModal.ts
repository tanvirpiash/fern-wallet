// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { LocalDateTime } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface RecurringRuleModalData {
  readonly initialStartDate: LocalDateTime | null;
  readonly initialIntervalN: number | null;
  readonly initialIntervalType: IntervalType | null;
  readonly initialOneTime: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function RecurringRuleModalData(
  p: Omit<RecurringRuleModalData, 'initialOneTime' | 'id'> & { initialOneTime?: boolean; id?: UUID },
): RecurringRuleModalData {
  return { ...p, initialOneTime: p.initialOneTime ?? false, id: p.id ?? UUID.randomUUID() };
}
