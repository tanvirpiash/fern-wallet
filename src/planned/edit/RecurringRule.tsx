// UI: not ported 1:1 — this screen/component will be designed fresh (see docs/porting/STATUS.md "Fresh UI").
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { LocalDateTime } from '@ivy/java/time';

// UI: RecurringRule — fresh design later

export function hasRecurringRule(
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
  oneTime: boolean,
): boolean {
  return startDate != null && ((intervalN != null && intervalType != null) || oneTime);
}

// UI: RecurringRuleCard — fresh design later

// @Preview Preview_Empty omitted
// @Preview Preview_Repeat omitted
// @Preview Preview_OneTime omitted
