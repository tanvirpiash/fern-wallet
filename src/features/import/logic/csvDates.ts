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
 * Whether `text` can parse with `pattern` as far as a cheap check tells: every literal of the pattern (separators,
 * quoted text) must be in the text, or a strict parse fails anyway. Lets an import skip most of the ~30 patterns per
 * row without building a parse and catching its exception. Patterns with optional sections, padding or reserved
 * characters aren't checked (true).
 */
export function mayParse(text: string, pattern: string): boolean {
  let literals = patternLiterals.get(pattern);
  if (literals === undefined) {
    literals = literalsOf(pattern);
    patternLiterals.set(pattern, literals);
  }
  return literals == null || literals.every((it) => text.includes(it));
}

const patternLiterals = new Map<string, readonly string[] | null>();

function literalsOf(pattern: string): readonly string[] | null {
  if (/[[\]{}#p]/.test(pattern)) return null;
  const out = new Set<string>();
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern.charAt(i);
    if (c === "'") {
      // quoted text ('' = a quote)
      const end = pattern.indexOf("'", i + 1);
      if (end < 0) return null;
      out.add(end === i + 1 ? "'" : pattern.slice(i + 1, end));
      i = end;
    } else if (!/[A-Za-z]/.test(c)) {
      out.add(c);
    }
  }
  return [...out];
}

/** The strict js-joda formatter of each pattern, built once (an import tries ~30 patterns per row). */
const strictFormatters = new Map<string, ReturnType<ReturnType<typeof DateTimeFormatter.ofPattern>['toJoda']>>();

function strictFormatter(pattern: string) {
  let formatter = strictFormatters.get(pattern);
  if (formatter == null) {
    // STRICT needs the proleptic year (`u`): `y` (year of era) without an era doesn't resolve
    formatter = DateTimeFormatter.ofPattern(pattern.replace(/y/g, 'u'))
      .toJoda()
      .withResolverStyle(ResolverStyle.STRICT);
    strictFormatters.set(pattern, formatter);
  }
  return formatter;
}

/**
 * Parses `text` with a java.time `pattern`, strictly (an impossible day throws instead of moving to the month's
 * last day). A date without time is 12:00; a 2-digit year is in the nearest century. NOTE: Kotlin resolved SMART
 * (31/04 → 30/04), read "99" as 2099 and put a date-only value of the manual import at 00:00.
 */
export function parseCsvDate(text: string, pattern: string): LocalDateTime {
  const formatter = strictFormatter(pattern);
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
