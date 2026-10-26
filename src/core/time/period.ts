/**
 * Time periods (Kotlin `TimePeriod`, `Month`, `FromToTimeRange`, `LastNTimeRange`): a month of a year (months start
 * on the "start day of month" setting), a from/to range, or the last N days/weeks/months/years — plus their ranges and
 * texts. Plain values and functions over the app clock (`./clock`).
 *
 *   const period = currentMonthPeriod(startDayOfMonth)
 *   const { from, to } = toRange(period, startDayOfMonth)
 *   toDisplayShort(period, startDayOfMonth)                  // "March" / "Mar, 2021" / "Mar 5 - Apr 4"
 */
import { LocalTime, type Instant, type LocalDate, type LocalDateTime, type ZoneId } from '@js-joda/core';
import { t } from '@fern/core/i18n';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import {
  INSTANT_MAX_SAFE,
  INSTANT_MIN_SAFE,
  nowInstant,
  nowLocal,
  startOfToday,
  today,
  toLocalDate,
  toUTC,
  zone,
} from './clock';
import { formatInstant } from './format';

// ---------------------------------------------------------------- intervals

/** Kotlin `IntervalType.forDisplay(intervalN)`: "day" / "days", "week" / "weeks", … (0 is plural). */
export function intervalForDisplay(type: IntervalType, intervalN: number): string {
  const plural = intervalN > 1 || intervalN === 0;
  switch (type) {
    case IntervalType.DAY:
      return plural ? t('days') : t('day');
    case IntervalType.WEEK:
      return plural ? t('weeks') : t('week');
    case IntervalType.MONTH:
      return plural ? t('months') : t('month');
    case IntervalType.YEAR:
      return plural ? t('years') : t('year');
  }
}

/**
 * Kotlin `IntervalType.incrementDate(date, intervalN)`: `intervalN` calendar days / weeks / months / years later in the
 * app zone (the wall-clock time stays; a month end clamps, e.g. Jan 31 + 1 month = Feb 28/29). NOTE: Kotlin stepped
 * months and years in UTC and days as 24 hours (one-zone rule, `./clock`).
 */
export function incrementDate(type: IntervalType, date: Instant, intervalN: number): Instant {
  const local = date.atZone(zone());
  switch (type) {
    case IntervalType.DAY:
      return local.plusDays(intervalN).toInstant();
    case IntervalType.WEEK:
      return local.plusWeeks(intervalN).toInstant();
    case IntervalType.MONTH:
      return local.plusMonths(intervalN).toInstant();
    case IntervalType.YEAR:
      return local.plusYears(intervalN).toInstant();
  }
}

// ---------------------------------------------------------------- Month

export interface Month {
  /** 1..12 */
  readonly monthValue: number;
  readonly name: string;
}

export function Month(p: Month): Month {
  return p;
}

export namespace Month {
  export function monthsList(): Month[] {
    return [
      Month({ monthValue: 1, name: t('january') }),
      Month({ monthValue: 2, name: t('february') }),
      Month({ monthValue: 3, name: t('march') }),
      Month({ monthValue: 4, name: t('april') }),
      Month({ monthValue: 5, name: t('may') }),
      Month({ monthValue: 6, name: t('june') }),
      Month({ monthValue: 7, name: t('july') }),
      Month({ monthValue: 8, name: t('august') }),
      Month({ monthValue: 9, name: t('september') }),
      Month({ monthValue: 10, name: t('october') }),
      Month({ monthValue: 11, name: t('november') }),
      Month({ monthValue: 12, name: t('december') }),
    ];
  }

  export function fromMonthValue(code: number): Month {
    const month = monthsList().find((it) => it.monthValue === code);
    if (month == null) throw new Error(`NoSuchElementException: no month ${code}`);
    return month;
  }
}

/** The month in the current year, on today's day of month (clamped by js-joda). */
export function monthDate(month: Month): LocalDate {
  return today().withMonth(month.monthValue);
}

// ---------------------------------------------------------------- ranges

export interface FromToTimeRange {
  readonly from: Instant | null;
  readonly to: Instant | null;
  /** the period chooser's "All time" (see `allTimeFromToRange`) */
  readonly allTime?: true;
}

export function FromToTimeRange(p: FromToTimeRange): FromToTimeRange {
  return p;
}

/**
 * The period chooser's "All time" (Kotlin `AllTime`): no start, until 24 hours from now. Marked as such: Kotlin took any
 * range without a start ending in the future for "All time", which a picked "To" day (today or later) now is too.
 */
export function allTimeFromToRange(): FromToTimeRange {
  return { from: null, to: nowInstant().plusSeconds(24 * 60 * 60), allTime: true };
}

/** Whether `range` is the period chooser's "All time". */
export function isAllTime(range: FromToTimeRange | null): boolean {
  return range?.allTime === true;
}

/** A range with both ends (Kotlin `ClosedTimeRange`). */
export interface ClosedTimeRange {
  readonly from: Instant;
  readonly to: Instant;
}

/** Kotlin `ClosedTimeRange` "all time": from the earliest safe instant to now. */
export function allTimeRange(): ClosedTimeRange {
  return { from: INSTANT_MIN_SAFE, to: nowInstant() };
}

/** Kotlin `FromToTimeRange.from()`: the start, else the earliest safe instant. */
export function rangeFrom(range: FromToTimeRange): Instant {
  return range.from ?? INSTANT_MIN_SAFE;
}

/** Kotlin `FromToTimeRange.to()`: the end, else the latest safe instant. */
export function rangeTo(range: FromToTimeRange): Instant {
  return range.to ?? INSTANT_MAX_SAFE;
}

/** Kotlin `toCloseTimeRange()` / `toUTCCloseTimeRange()`: open ends become the safe bounds. */
export function toClosedRange(range: FromToTimeRange): ClosedTimeRange {
  return { from: rangeFrom(range), to: rangeTo(range) };
}

/** Kotlin `FromToTimeRange.includes(dateTime)`: strictly between the (safe) ends. */
export function rangeIncludes(range: FromToTimeRange, dateTime: Instant): boolean {
  return dateTime.isAfter(rangeFrom(range)) && dateTime.isBefore(rangeTo(range));
}

/**
 * The one rule for planned payments on every screen (Home, account, category, report): due today (app zone) or later
 * = upcoming, due before today 00:00 = overdue. A payment due earlier today is still upcoming.
 */
export function isDueUpcoming(dueDate: Instant, now: Instant = nowInstant()): boolean {
  return !dueDate.isBefore(startOfDay(now));
}

/** Due before today 00:00 (app zone) — see `isDueUpcoming`. */
export function isDueOverdue(dueDate: Instant, now: Instant = nowInstant()): boolean {
  return dueDate.isBefore(startOfDay(now));
}

/** The day `startOfDay` worked out last: its 00:00, the next day's 00:00 and the zone (rows ask for it one by one). */
let lastDay: { readonly zone: ZoneId; readonly start: Instant; readonly end: Instant } | null = null;

/** 00:00 of the instant's day in the app zone. */
function startOfDay(instant: Instant): Instant {
  const current = zone();
  if (
    lastDay != null &&
    lastDay.zone === current &&
    !instant.isBefore(lastDay.start) &&
    instant.isBefore(lastDay.end)
  ) {
    return lastDay.start;
  }
  const date = toLocalDate(instant);
  const start = toUTC(date.atStartOfDay());
  lastDay = { zone: current, start, end: toUTC(date.plusDays(1).atStartOfDay()) };
  return start;
}

/** Within the (safe) ends, both included — like the database reads (`dateTime >= from AND dateTime <= to`). */
export function rangeContains(range: FromToTimeRange, dateTime: Instant): boolean {
  return !dateTime.isBefore(rangeFrom(range)) && !dateTime.isAfter(rangeTo(range));
}

/**
 * Kotlin `upcomingFrom()`: where the upcoming planned payments of the range start — today 00:00 (app zone) when the
 * range includes it, else the range's start. NOTE: Kotlin started at now, so a payment due earlier today was neither
 * upcoming nor overdue on the account / category screens (Home counts it as upcoming).
 */
export function upcomingFrom(range: FromToTimeRange): Instant {
  const start = startOfToday();
  return rangeIncludes(range, start) ? start : rangeFrom(range);
}

/** Kotlin `overdueTo()`: where the overdue planned payments of the range end — today 00:00 when the range includes it, else the range's end (see `upcomingFrom`). */
export function overdueTo(range: FromToTimeRange): Instant {
  const start = startOfToday();
  return rangeIncludes(range, start) ? start : rangeTo(range);
}

export interface LastNTimeRange {
  readonly periodN: number;
  readonly periodType: IntervalType;
}

export function LastNTimeRange(p: LastNTimeRange): LastNTimeRange {
  return p;
}

/** Where the last-N range starts (now − N intervals). */
export function lastNFrom(range: LastNTimeRange): Instant {
  return incrementDate(range.periodType, nowInstant(), -range.periodN);
}

/** "3 weeks" */
export function lastNForDisplay(range: LastNTimeRange): string {
  return `${range.periodN} ${intervalForDisplay(range.periodType, range.periodN)}`;
}

/**
 * The custom range of the period chooser with a new "from" day (its 00:00 in the app zone; null clears it). Null when
 * neither end is left.
 */
export function rangeWithFromDay(range: FromToTimeRange | null, day: LocalDate | null): FromToTimeRange | null {
  if (day == null && range?.to == null) return null;
  return FromToTimeRange({ from: day != null ? toUTC(day.atStartOfDay()) : null, to: range?.to ?? null });
}

/**
 * The custom range of the period chooser with a new "to" day: the whole day counts (its last moment in the app zone;
 * null clears it). Null when neither end is left. NOTE: Kotlin took the day's 00:00 when no range existed yet (so
 * "To Mar 5" left Mar 5 out) and the day's end otherwise.
 */
export function rangeWithToDay(range: FromToTimeRange | null, day: LocalDate | null): FromToTimeRange | null {
  if (range?.from == null && day == null) return null;
  return FromToTimeRange({ from: range?.from ?? null, to: day != null ? toUTC(atEndOfDay(day)) : null });
}

/** "Mar 5 - Apr 4" / "From Mar 5" / "To Apr 4" / "Range" (dates in the app zone). */
export function rangeToDisplay(range: FromToTimeRange): string {
  const style = { weekDay: false };
  const { from, to } = range;
  if (from != null && to != null) return `${formatInstant(from, style)} - ${formatInstant(to, style)}`;
  if (from != null) return `From ${formatInstant(from, style)}`;
  if (to != null) return `To ${formatInstant(to, style)}`;
  return 'Range';
}

// ---------------------------------------------------------------- TimePeriod

export interface TimePeriod {
  readonly month: Month | null;
  readonly year: number | null;
  readonly fromToRange: FromToTimeRange | null;
  readonly lastNRange: LastNTimeRange | null;
}

export function TimePeriod(p: Partial<TimePeriod> = {}): TimePeriod {
  return { month: null, year: null, fromToRange: null, lastNRange: null, ...p };
}

/**
 * The monthly period running today (app zone):
 * 1. startDayOfMonth = 1, today = Nov. 10 → Nov. 1 - Nov. 30
 * 2. startDayOfMonth = 10, today = Nov. 9 → Oct. 10 - Nov. 9
 * 3. startDayOfMonth = 10, today = Nov. 10 → Nov. 10 - Dec. 9
 */
export function currentMonthPeriod(startDayOfMonth: number): TimePeriod {
  const todayDate = today();
  // e.g. month = Nov, startDate = 7: the period runs from Nov (7) till Dec (6) → a new period starts once today >= 7.
  // A start day past the month's end starts on its last day (`withDayOfMonthSafe`, start day 31: Feb 28, Apr 30).
  // NOTE: Kotlin compared with the start day itself, so on Feb 28 / Apr 30 (start day 31) "this month" was the
  // previous period, which had already ended.
  const newPeriodStarted = todayDate.dayOfMonth() >= Math.min(startDayOfMonth, todayDate.lengthOfMonth());
  // not started yet: the ongoing period is the previous month's
  const periodDate = newPeriodStarted ? todayDate : todayDate.minusMonths(1);
  return TimePeriod({ month: Month.fromMonthValue(periodDate.monthValue()), year: periodDate.year() });
}

export function isValid(period: TimePeriod): boolean {
  return period.month != null || period.fromToRange != null || period.lastNRange != null;
}

/** The month period `increment` months away from `month` of `year`. */
export function incrementMonthPeriod(month: Month, increment: number, year: number): TimePeriod {
  const incremented = monthDate(month).withYear(year).plusMonths(increment);
  return TimePeriod({ month: Month.fromMonthValue(incremented.monthValue()), year: incremented.year() });
}

/** The day `targetDayOfMonth` of `date`'s month, or the month's last day when it's shorter. */
export function withDayOfMonthSafe(date: LocalDate, targetDayOfMonth: number): LocalDate {
  const maxDayOfMonth = date.lengthOfMonth();
  return date.withDayOfMonth(targetDayOfMonth > maxDayOfMonth ? maxDayOfMonth : targetDayOfMonth);
}

/** The last moment of the day (23:59:59.999999999). NOTE: Kotlin used 23:59:59, leaving the last second out. */
export function atEndOfDay(date: LocalDate): LocalDateTime {
  return date.atTime(LocalTime.MAX);
}

function startOfMonth(date: LocalDate): Instant {
  return toUTC(date.withDayOfMonth(1).atStartOfDay());
}

function endOfMonth(date: LocalDate): Instant {
  return toUTC(date.withDayOfMonth(date.lengthOfMonth()).atTime(LocalTime.MAX));
}

/** e.g. start day 14: 14.10 00:00 – 13.11 23:59:59.999999999 (app zone). */
function customStartDayOfMonthPeriodRange(date: LocalDate, startDayOfMonth: number): readonly [Instant, Instant] {
  const from = toUTC(withDayOfMonthSafe(date, startDayOfMonth).atStartOfDay());
  // startDayOfMonth != 1 shifts the month N days forward, so `to` is in the next month (14.10-13.11, not 14.10-14.11)
  const to = toUTC(atEndOfDay(withDayOfMonthSafe(date.plusMonths(1), startDayOfMonth).minusDays(1)));
  return [from, to];
}

/** The period's instants. A period without month / range / last N is the current month. */
export function toRange(period: TimePeriod, startDayOfMonth: number): FromToTimeRange {
  const { month, year, fromToRange, lastNRange } = period;
  if (month != null) {
    const date = year != null ? monthDate(month).withYear(year) : monthDate(month);
    const [from, to] =
      startDayOfMonth !== 1
        ? customStartDayOfMonthPeriodRange(date, startDayOfMonth)
        : ([startOfMonth(date), endOfMonth(date)] as const);
    return FromToTimeRange({ from, to });
  }
  if (fromToRange != null) return fromToRange;
  // "the last N …" includes the rest of today (NOTE: Kotlin ended at now, leaving out entries later today)
  if (lastNRange != null) return FromToTimeRange({ from: lastNFrom(lastNRange), to: toUTC(atEndOfDay(today())) });
  const date = today();
  return FromToTimeRange({ from: startOfMonth(date), to: endOfMonth(date) });
}

const MonthNameAbbreviationLength = 3;

function displayMonthStartingOn1st(period: TimePeriod, month: Month): string {
  const year = period.year;
  // another year: "Mar, 2021"
  if (year != null && nowLocal().year() !== year) {
    return `${month.name.substring(0, MonthNameAbbreviationLength)}, ${year}`;
  }
  return month.name;
}

/** The period chip text: "March", "Mar, 2021", "Mar 5 - Apr 4", "Last 3 weeks", "Custom". */
export function toDisplayShort(period: TimePeriod, startDayOfMonth: number): string {
  const { month, fromToRange, lastNRange } = period;
  if (month != null) {
    if (startDayOfMonth === 1) return displayMonthStartingOn1st(period, month);
    const range = toRange(period, startDayOfMonth);
    const style = { weekDay: false };
    // Kotlin string templates print `null` for a null `range.from?.formatLocal(style)`
    const fromText = range.from != null ? formatInstant(range.from, style) : 'null';
    const toText = range.to != null ? formatInstant(range.to, style) : 'null';
    return `${fromText} - ${toText}`;
  }
  if (fromToRange != null) return rangeToDisplay(fromToRange);
  if (lastNRange != null) return `Last ${lastNForDisplay(lastNRange)}`;
  return 'Custom';
}

/** The period in a sentence: "March", "Mar 5 - Apr 4", "the last 3 weeks". */
export function toDisplayLong(period: TimePeriod, startDayOfMonth: number): string {
  const { month, fromToRange, lastNRange } = period;
  if (month != null) {
    if (startDayOfMonth === 1) return displayMonthStartingOn1st(period, month);
    return rangeToDisplay(toRange(period, startDayOfMonth));
  }
  if (fromToRange != null) return rangeToDisplay(fromToRange);
  if (lastNRange != null) return `the last ${lastNForDisplay(lastNRange)}`;
  return rangeToDisplay(toRange(period, startDayOfMonth));
}
