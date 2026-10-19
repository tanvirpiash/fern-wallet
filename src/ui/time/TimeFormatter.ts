import type { Instant, LocalDateTime, LocalTime } from '@ivy/java/time';
import { binding, type Injectable } from '@ivy/di/Hilt';
import { IvyUiBindings } from '@ivy/ui/di/IvyUiBindings';

/**
 * NOTE(port): Kotlin member extensions become methods taking the receiver first. The two `format`
 * extensions (`LocalDateTime.format(style)` and `LocalTime.format()`) are one overloaded method:
 *   with(timeFormatter) { dateTime.format(style) }  ->  timeFormatter.format(dateTime, style)
 *   with(timeFormatter) { time.format() }           ->  timeFormatter.format(time)
 *   with(timeFormatter) { instant.formatLocal(s) }  ->  timeFormatter.formatLocal(instant, s)
 */
export interface TimeFormatter {
  format(self: LocalDateTime, style: TimeFormatter.Style): string;
  format(self: LocalTime): string;
  formatLocal(self: Instant, style: TimeFormatter.Style): string;
  formatUtc(self: Instant, style: TimeFormatter.Style): string;
}

export namespace TimeFormatter {
  // NOTE(port): the `Injectable` (Tag + layer) lives in the namespace because `Style` makes it a value namespace.
  const injectable: Injectable<TimeFormatter> = binding<TimeFormatter>(
    'com.ivy.ui.time.TimeFormatter',
    () => IvyUiBindings.timeFormatter,
  );
  export const Tag = injectable.Tag;
  export const layer = injectable.layer;

  /**
   * Possible formats:
   * - Today, Aug 29
   * - Thu, Aug 29 2025
   * - Yesterday, May 05 17:03
   * - Sep 15 22:21
   * - Oct 16 12:30am
   */
  export type Style = Style.DateAndTime | Style.DateOnly;

  export namespace Style {
    /**
     * @param includeWeekDay whether to include Yesterday/Today/Tomorrow/Mon/Tue/Wed/.../Sun
     */
    export interface DateAndTime {
      readonly _tag: 'DateAndTime';
      readonly includeWeekDay: boolean;
    }

    export function DateAndTime(p: Omit<DateAndTime, '_tag'>): DateAndTime {
      return { _tag: 'DateAndTime', ...p };
    }

    /**
     * @param includeWeekDay whether to include Yesterday/Today/Tomorrow/Mon/Tue/Wed/.../Sun
     */
    export interface DateOnly {
      readonly _tag: 'DateOnly';
      readonly includeWeekDay: boolean;
    }

    export function DateOnly(p: Omit<DateOnly, '_tag'>): DateOnly {
      return { _tag: 'DateOnly', ...p };
    }
  }
}
