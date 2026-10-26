/**
 * CSV import dates (both import paths): one day / month order per file, strict parsing (an impossible day such as
 * 31/04 or 29/02/2023 doesn't parse), 2-digit years in the nearest century, a date without time at 12:00, and
 * timestamps with an offset / zone as that moment.
 *
 *   const order = fileDayMonthOrder(dateValues)        // from the data, else the device locale's order
 *   orderedPatterns(PATTERNS, order)                   // the patterns that read d/M in that order (year-first ones kept)
 *   parseCsvDate('31/12/99 10:00', 'd/M/yy H:mm')      // 1999-12-31T10:00 (throws when it doesn't parse)
 *
 * Wall clocks are in the app zone (one-zone rule, `@fern/core/time/clock`); callers turn them into instants (`toUTC`).
 */
import { Instant, LocalDate, LocalDateTime, ResolverStyle, ZonedDateTime } from '@js-joda/core';
import { Locale } from '@fern/core/i18n/locale';
import { today } from '@fern/core/time/clock';
import { DateTimeFormatter } from '@fern/core/time/dateTimeFormatter';

export type DayMonthOrder = 'dayFirst' | 'monthFirst';

/** "15/01/2023", "1-2-24 10:00", "03.04.2024": the first two numeric fields of a value that starts with them. */
const LEADING_FIELDS = /^\s*(\d{1,2})[/\-. ](\d{1,2})[/\-. ]\d{2,4}(?!\d)/;

/**
 * The order the values tell: a first field above 12 → day first, a second field above 12 → month first. Null when no
 * value tells, or when values tell both.
 */
export function inferDayMonthOrder(values: Iterable<string | null>): DayMonthOrder | null {
  let dayFirst = false;
  let monthFirst = false;
  for (const value of values) {
    const match = value != null ? LEADING_FIELDS.exec(value) : null;
    if (match == null) continue;
    if (Number(match[1]) > 12) dayFirst = true;
    if (Number(match[2]) > 12) monthFirst = true;
  }
  if (dayFirst === monthFirst) return null;
  return dayFirst ? 'dayFirst' : 'monthFirst';
}

/** The device locale's numeric date order (en-US: month first; en-GB, en-BD, …: day first). */
export function localeDayMonthOrder(locale: Locale = Locale.getDefault()): DayMonthOrder {
  try {
    const parts = new Intl.DateTimeFormat(locale.toLanguageTag() || undefined, {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2021, 11, 25)));
    const day = parts.findIndex((it) => it.type === 'day');
    const month = parts.findIndex((it) => it.type === 'month');
    return month >= 0 && day >= 0 && month < day ? 'monthFirst' : 'dayFirst';
  } catch {
    return 'dayFirst';
  }
}

/** The file's order: what its values tell, else the device locale's. */
export function fileDayMonthOrder(values: Iterable<string | null>): DayMonthOrder {
  return inferDayMonthOrder(values) ?? localeDayMonthOrder();
}

/** The patterns that read day and month in `order`; patterns starting with the year are kept as they are. */
export function orderedPatterns(patterns: readonly string[], order: DayMonthOrder): string[] {
  return patterns.filter((pattern) => {
    if (pattern.startsWith('y')) return true;
    const d = pattern.indexOf('d');
    const m = pattern.indexOf('M');
    if (d < 0 || m < 0) return true;
    return order === 'dayFirst' ? d < m : m < d;
  });
}

/** "dd/MM/yyyy HH:mm" → "d/M/yyyy HH:mm": single-digit days and months parse too (month names `MMM` stay). */
export function flexibleDigits(pattern: string): string {
  return pattern.replace(/(?<!d)dd(?!d)/g, 'd').replace(/(?<!M)MM(?!M)/g, 'M');
}

const hasTime = (pattern: string): boolean => /[Hhkm]/.test(pattern);
const twoDigitYear = (pattern: string): boolean => /(^|[^y])yy([^y]|$)/.test(pattern);

/**
 * Parses `text` with a java.time `pattern`, strictly (an impossible day throws instead of moving to the month's
 * last day). A date without time is 12:00; a 2-digit year is in the nearest century. NOTE: Kotlin resolved SMART
 * (31/04 → 30/04), read "99" as 2099 and put a date-only value of the manual import at 00:00.
 */
export function parseCsvDate(text: string, pattern: string): LocalDateTime {
  // STRICT needs the proleptic year (`u`): `y` (year of era) without an era doesn't resolve
  const formatter = DateTimeFormatter.ofPattern(pattern.replace(/y/g, 'u'))
    .toJoda()
    .withResolverStyle(ResolverStyle.STRICT);
  const parsed = hasTime(pattern)
    ? LocalDateTime.parse(text, formatter)
    : LocalDate.parse(text, formatter).atTime(12, 0);
  return twoDigitYear(pattern) && parsed.year() > today().year() + 20 ? parsed.minusYears(100) : parsed;
}

/**
 * A timestamp with an offset or zone ("2023-01-15T14:30:00+01:00", "…Z", RFC 1123) as that moment; null when the text
 * has none. NOTE: Kotlin dropped the offset and read the wall clock in the device zone.
 */
export function parseMoment(text: string): Instant | null {
  for (const format of [DateTimeFormatter.ISO_DATE_TIME, DateTimeFormatter.RFC_1123_DATE_TIME]) {
    try {
      return ZonedDateTime.parse(text, format).toInstant();
    } catch {
      // no offset / zone, or another format
    }
  }
  return null;
}
