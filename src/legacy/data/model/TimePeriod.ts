import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Instant, LocalDate } from '@ivy/java/time';
import type { Pair } from '@ivy/kotlin/Kotlin';
import { atEndOfDay, dateNowUTC, endOfMonth, startOfMonth, withDayOfMonthSafe } from '@ivy/legacy/utils/DateExt';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { FromToTimeRange, toDisplay } from './FromToTimeRange';
import { forDisplay, fromDate, type LastNTimeRange } from './LastNTimeRange';
import { Month, toDate } from './Month';

const MonthNameAbbreviationLength = 3;

/** @Immutable */
export interface TimePeriod {
  readonly month: Month | null;
  readonly year: number | null;
  readonly fromToRange: FromToTimeRange | null;
  readonly lastNRange: LastNTimeRange | null;
}

export function TimePeriod(p: Partial<TimePeriod> = {}): TimePeriod {
  return {
    month: null,
    year: null,
    fromToRange: null,
    lastNRange: null,
    ...p,
  };
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace TimePeriod {
  /**
   * Examples:
   * 1. startDateOfMonth = 1, today = Nov. 10
   * return Nov. 1 - Nov. 30
   *
   * 2. startDateOfMonth = 10, today = Nov. 9
   * return Oct. 10 - Nov. 9
   *
   * 3. startDateOfMonth = 10, today = Nov. 10
   * return Nov. 10 - Dec. 9
   */
  export function currentMonth(startDayOfMonth: number): TimePeriod {
    const dateNowUTC_ = dateNowUTC();
    const dayToday = dateNowUTC_.dayOfMonth();

    // Examples month = Nov. startDate = 7; Period = from Nov (7) till Dec (6)
    // => new period starts if today => startDayOfMonth
    const newPeriodStarted = dayToday >= startDayOfMonth;

    const periodDate = newPeriodStarted
      ? // new monthly period has already started then observe it => current month
        dateNowUTC_
      : // new monthly period hasn't yet started then observe the ongoing one => previous month
        dateNowUTC_.minusMonths(1);

    return TimePeriod({
      month: Month.fromMonthValue(periodDate.monthValue()),
      year: periodDate.year(),
    });
  }
}

export function isValid(self: TimePeriod): boolean {
  return self.month != null || self.fromToRange != null || self.lastNRange != null;
}

export function toRange(
  self: TimePeriod,
  startDateOfMonth: number,
  timeConverter: TimeConverter,
  timeProvider: TimeProvider,
): FromToTimeRange {
  const month = self.month;
  const year = self.year;
  const fromToRange = self.fromToRange;
  const lastNRange = self.lastNRange;
  if (month != null) {
    const date = year != null ? toDate(month).withYear(year) : toDate(month);
    const [from, to] =
      startDateOfMonth !== 1
        ? customStartDayOfMonthPeriodRange(date, startDateOfMonth, timeConverter)
        : ([startOfMonth(date, timeConverter), endOfMonth(date, timeConverter)] as const);

    return FromToTimeRange({
      from: from,
      to: to,
    });
  } else if (fromToRange != null) {
    return fromToRange;
  } else if (lastNRange != null) {
    return FromToTimeRange({
      from: fromDate(lastNRange, timeProvider),
      to: timeProvider.utcNow(),
    });
  } else {
    const date = dateNowUTC();
    return FromToTimeRange({
      from: startOfMonth(date, timeConverter),
      to: endOfMonth(date, timeConverter),
    });
  }
}

function customStartDayOfMonthPeriodRange(
  date: LocalDate,
  startDateOfMonth: number,
  timeConverter: TimeConverter,
): Pair<Instant, Instant> {
  const from = timeConverter.toUTC(withDayOfMonthSafe(date, startDateOfMonth).atStartOfDay());

  const to = timeConverter.toUTC(
    atEndOfDay(
      withDayOfMonthSafe(
        date
          // startDayOfMonth != 1 just shift N day the month forward so to should +1 month
          .plusMonths(1),
        startDateOfMonth,
      )
        // e.g. Correct: 14.10-13.11 (Incorrect: 14.10-14.11)
        .minusDays(1),
    ),
  );

  return [from, to];
}

export function toDisplayShort(
  self: TimePeriod,
  startDateOfMonth: number,
  timeConverter: TimeConverter,
  timeProvider: TimeProvider,
  timeFormatter: TimeFormatter,
): string {
  const month = self.month;
  const fromToRange = self.fromToRange;
  const lastNRange = self.lastNRange;
  if (month != null) {
    if (startDateOfMonth === 1) {
      return displayMonthStartingOn1st(self, month, timeProvider);
    } else {
      const range = toRange(self, startDateOfMonth, timeConverter, timeProvider);
      const style = TimeFormatter.Style.DateOnly({ includeWeekDay: false });
      // NOTE(port): Kotlin string templates print `null` for a null `range.from?.formatLocal(style)`.
      const fromText = range.from != null ? timeFormatter.formatLocal(range.from, style) : 'null';
      const toText = range.to != null ? timeFormatter.formatLocal(range.to, style) : 'null';
      return `${fromText} - ${toText}`;
    }
  } else if (fromToRange != null) {
    return toDisplay(fromToRange, timeFormatter);
  } else if (lastNRange != null) {
    return `Last ${forDisplay(lastNRange)}`;
  } else {
    return 'Custom';
  }
}

export function toDisplayLong(
  self: TimePeriod,
  startDateOfMonth: number,
  timeProvider: TimeProvider,
  timeConverter: TimeConverter,
  timeFormatter: TimeFormatter,
): string {
  const month = self.month;
  const fromToRange = self.fromToRange;
  const lastNRange = self.lastNRange;
  if (month != null) {
    if (startDateOfMonth === 1) {
      return displayMonthStartingOn1st(self, month, timeProvider);
    } else {
      return toDisplay(toRange(self, startDateOfMonth, timeConverter, timeProvider), timeFormatter);
    }
  } else if (fromToRange != null) {
    return toDisplay(fromToRange, timeFormatter);
  } else if (lastNRange != null) {
    return `the last ${forDisplay(lastNRange)}`;
  } else {
    return toDisplay(toRange(self, startDateOfMonth, timeConverter, timeProvider), timeFormatter);
  }
}

function displayMonthStartingOn1st(self: TimePeriod, month: Month, timeProvider: TimeProvider): string {
  const year = self.year;
  if (year != null && timeProvider.localNow().year() !== year) {
    // not this year
    return `${month.name.substring(0, MonthNameAbbreviationLength)}, ${year}`;
  } else {
    // this year
    return month.name;
  }
}
