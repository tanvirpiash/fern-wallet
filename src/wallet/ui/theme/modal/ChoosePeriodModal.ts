// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import { UUID } from '@ivy/kotlin/UUID';
import type { Month } from '@ivy/legacy/data/model/Month';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface ChoosePeriodModalData {
  readonly id: UUID;
  readonly period: TimePeriod;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function ChoosePeriodModalData(p: Omit<ChoosePeriodModalData, 'id'> & { id?: UUID }): ChoosePeriodModalData {
  return { id: p.id ?? UUID.randomUUID(), period: p.period };
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface MonthYear {
  readonly month: Month;
  readonly year: number;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function MonthYear(p: MonthYear): MonthYear {
  return p;
}

/** `MonthYear.forDisplay(currentYear)` */
export function forDisplay(self: MonthYear, currentYear: number): string {
  if (self.year !== currentYear) {
    // not current year
    return `${self.month.name}, ${self.year}`;
  } else {
    // current year
    return self.month.name;
  }
}
