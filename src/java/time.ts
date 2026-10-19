/**
 * `java.time.*` -> `@js-joda/core` (a faithful port of java.time). Import java.time types from here:
 *
 *   import java.time.LocalDateTime       -> import { LocalDateTime } from '@ivy/java/time'
 *   DateTimeFormatter.ofPattern(p, loc)  -> DateTimeFormatter.ofPattern(p, loc)   (locale-aware text, see below)
 *
 * js-joda's core `DateTimeFormatter` can't print localized text fields (MMM, EEEE, a) without its
 * CLDR locale packages, so `DateTimeFormatter` here is a drop-in that formats text fields through
 * `Intl` (Hermes) and delegates parsing to js-joda.
 */
import '@js-joda/timezone';
import {
  ChronoField,
  DateTimeFormatter as JodaDateTimeFormatter,
  type TemporalAccessor,
  type TemporalQuery,
} from '@js-joda/core';
import { Locale } from './util';

export {
  Clock,
  DayOfWeek,
  Duration,
  Instant,
  LocalDate,
  LocalDateTime,
  LocalTime,
  Month,
  MonthDay,
  OffsetDateTime,
  Period,
  Year,
  YearMonth,
  ZoneId,
  ZoneOffset,
  ZonedDateTime,
  ChronoField,
  ChronoUnit,
  TemporalAdjusters,
  DateTimeParseException,
  DateTimeException,
  ResolverStyle,
} from '@js-joda/core';
export type { Temporal, TemporalAccessor, TemporalAdjuster } from '@js-joda/core';

type Token = { kind: 'field'; letter: string; count: number } | { kind: 'literal'; text: string };

function tokenize(pattern: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < pattern.length) {
    const c = pattern[i];
    if (c === "'") {
      let j = i + 1;
      let text = '';
      while (j < pattern.length) {
        if (pattern[j] === "'") {
          if (pattern[j + 1] === "'") {
            text += "'";
            j += 2;
            continue;
          }
          break;
        }
        text += pattern[j++];
      }
      tokens.push({ kind: 'literal', text: text.length === 0 && j === i + 1 ? "'" : text });
      i = j + 1;
    } else if (/[A-Za-z]/.test(c)) {
      let j = i;
      while (pattern[j] === c) j++;
      tokens.push({ kind: 'field', letter: c, count: j - i });
      i = j;
    } else {
      tokens.push({ kind: 'literal', text: c });
      i++;
    }
  }
  return tokens;
}

const nameCache = new Map<string, string[]>();

function names(locale: Locale, kind: 'month' | 'weekday' | 'ampm', width: 'long' | 'short' | 'narrow'): string[] {
  const tag = locale.toLanguageTag() || 'en';
  const key = `${tag}|${kind}|${width}`;
  const cached = nameCache.get(key);
  if (cached) return cached;
  let result: string[];
  try {
    if (kind === 'month') {
      const f = new Intl.DateTimeFormat(tag, { month: width, timeZone: 'UTC' });
      result = Array.from({ length: 12 }, (_, m) => f.format(new Date(Date.UTC(2021, m, 15))));
    } else if (kind === 'weekday') {
      // index 0 = Monday (ISO, like DayOfWeek.MONDAY.value - 1); 2021-03-01 was a Monday
      const f = new Intl.DateTimeFormat(tag, { weekday: width, timeZone: 'UTC' });
      result = Array.from({ length: 7 }, (_, d) => f.format(new Date(Date.UTC(2021, 2, 1 + d))));
    } else {
      const f = new Intl.DateTimeFormat(tag, { hour: 'numeric', hour12: true, timeZone: 'UTC' });
      const part = (h: number) =>
        f.formatToParts(new Date(Date.UTC(2021, 0, 1, h))).find((p) => p.type === 'dayPeriod')?.value ??
        (h < 12 ? 'AM' : 'PM');
      result = [part(9), part(21)];
    }
  } catch {
    const en =
      kind === 'month'
        ? [
            'January',
            'February',
            'March',
            'April',
            'May',
            'June',
            'July',
            'August',
            'September',
            'October',
            'November',
            'December',
          ]
        : kind === 'weekday'
          ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
          : ['AM', 'PM'];
    result = width === 'long' || kind === 'ampm' ? en : en.map((s) => s.slice(0, width === 'short' ? 3 : 1));
  }
  nameCache.set(key, result);
  return result;
}

function pad(n: number, width: number): string {
  const neg = n < 0;
  const s = String(Math.abs(n)).padStart(width, '0');
  return neg ? '-' + s : s;
}

function get(t: TemporalAccessor, field: ChronoField): number {
  return t.get(field);
}

function formatField(t: TemporalAccessor, letter: string, count: number, locale: Locale): string {
  switch (letter) {
    case 'y':
    case 'u': {
      const year = get(t, ChronoField.YEAR);
      if (count === 2) return pad(((year % 100) + 100) % 100, 2);
      return pad(year, count);
    }
    case 'M':
    case 'L': {
      const m = get(t, ChronoField.MONTH_OF_YEAR);
      if (count <= 2) return pad(m, count);
      if (count === 3) return names(locale, 'month', 'short')[m - 1];
      if (count === 4) return names(locale, 'month', 'long')[m - 1];
      return names(locale, 'month', 'narrow')[m - 1];
    }
    case 'd':
      return pad(get(t, ChronoField.DAY_OF_MONTH), count);
    case 'D':
      return pad(get(t, ChronoField.DAY_OF_YEAR), count);
    case 'E':
    case 'e':
    case 'c': {
      const dow = get(t, ChronoField.DAY_OF_WEEK); // 1 = Monday
      if ((letter === 'e' || letter === 'c') && count <= 2) return pad(dow, count);
      if (count <= 3) return names(locale, 'weekday', 'short')[dow - 1];
      if (count === 4) return names(locale, 'weekday', 'long')[dow - 1];
      return names(locale, 'weekday', 'narrow')[dow - 1];
    }
    case 'a':
      return names(locale, 'ampm', 'short')[get(t, ChronoField.AMPM_OF_DAY)];
    case 'H':
      return pad(get(t, ChronoField.HOUR_OF_DAY), count);
    case 'k': {
      const h = get(t, ChronoField.HOUR_OF_DAY);
      return pad(h === 0 ? 24 : h, count);
    }
    case 'h': {
      const h = get(t, ChronoField.HOUR_OF_AMPM);
      return pad(h === 0 ? 12 : h, count);
    }
    case 'K':
      return pad(get(t, ChronoField.HOUR_OF_AMPM), count);
    case 'm':
      return pad(get(t, ChronoField.MINUTE_OF_HOUR), count);
    case 's':
      return pad(get(t, ChronoField.SECOND_OF_MINUTE), count);
    case 'S': {
      const nano = get(t, ChronoField.NANO_OF_SECOND);
      return String(nano).padStart(9, '0').slice(0, count);
    }
    case 'n':
      return pad(get(t, ChronoField.NANO_OF_SECOND), count);
    default:
      throw new Error(`IllegalArgumentException: Unsupported pattern letter: ${letter}`);
  }
}

/** `java.time.format.FormatStyle` */
export enum FormatStyle {
  FULL = 'full',
  LONG = 'long',
  MEDIUM = 'medium',
  SHORT = 'short',
}

/**
 * Use `formatter.format(temporal)` (typed). `temporal.format(formatter)` also works at runtime, but js-joda's
 * typings won't accept this class (private members), so prefer the former in ported code.
 */
export class DateTimeFormatter {
  private readonly tokens: Token[];
  private jodaParser: JodaDateTimeFormatter | null = null;

  private constructor(
    readonly pattern: string,
    readonly locale: Locale | null,
  ) {
    this.tokens = tokenize(pattern);
  }

  /** `DateTimeFormatter.ofLocalizedDateTime/Date/Time(style)` — formatted through `Intl` with the default locale. */
  static ofLocalizedDateTime(dateStyle: FormatStyle, timeStyle: FormatStyle = dateStyle): DateTimeFormatter {
    return DateTimeFormatter.localized({ dateStyle, timeStyle });
  }

  static ofLocalizedDate(style: FormatStyle): DateTimeFormatter {
    return DateTimeFormatter.localized({ dateStyle: style });
  }

  static ofLocalizedTime(style: FormatStyle): DateTimeFormatter {
    return DateTimeFormatter.localized({ timeStyle: style });
  }

  private static localized(opts: { dateStyle?: FormatStyle; timeStyle?: FormatStyle }): DateTimeFormatter {
    const f = new DateTimeFormatter('', null);
    f.intlOptions = opts;
    return f;
  }

  /** @internal set for localized formatters */
  private intlOptions: { dateStyle?: FormatStyle; timeStyle?: FormatStyle } | null = null;

  /** Java `DateTimeFormatter.ofPattern(pattern)` uses `Locale.getDefault(FORMAT)` */
  static ofPattern(pattern: string, locale?: Locale): DateTimeFormatter {
    return new DateTimeFormatter(pattern, locale ?? null);
  }

  withLocale(locale: Locale): DateTimeFormatter {
    return new DateTimeFormatter(this.pattern, locale);
  }

  format(temporal: TemporalAccessor): string {
    const locale = this.locale ?? Locale.getDefault();
    if (this.intlOptions) {
      // Treat the temporal's fields as wall-clock values (formatted in UTC so no zone shift happens).
      const has = (f: ChronoField) => temporal.isSupported(f);
      const y = has(ChronoField.YEAR) ? temporal.get(ChronoField.YEAR) : 1970;
      const mo = has(ChronoField.MONTH_OF_YEAR) ? temporal.get(ChronoField.MONTH_OF_YEAR) : 1;
      const d = has(ChronoField.DAY_OF_MONTH) ? temporal.get(ChronoField.DAY_OF_MONTH) : 1;
      const h = has(ChronoField.HOUR_OF_DAY) ? temporal.get(ChronoField.HOUR_OF_DAY) : 0;
      const mi = has(ChronoField.MINUTE_OF_HOUR) ? temporal.get(ChronoField.MINUTE_OF_HOUR) : 0;
      const s = has(ChronoField.SECOND_OF_MINUTE) ? temporal.get(ChronoField.SECOND_OF_MINUTE) : 0;
      return new Intl.DateTimeFormat(locale.toLanguageTag() || undefined, {
        ...this.intlOptions,
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(y, mo - 1, d, h, mi, s)));
    }
    return this.tokens
      .map((t) => (t.kind === 'literal' ? t.text : formatField(temporal, t.letter, t.count, locale)))
      .join('');
  }

  /** Parsing delegates to js-joda (numeric patterns + English text). */
  parse<T>(text: string, query: TemporalQuery<T>): T {
    if (!this.jodaParser) {
      this.jodaParser = JodaDateTimeFormatter.ofPattern(this.pattern);
    }
    return this.jodaParser.parse(text, query);
  }

  /** For APIs that require a real js-joda formatter (e.g. `LocalDate.parse(text, f)`). */
  toJoda(): JodaDateTimeFormatter {
    if (!this.jodaParser) {
      this.jodaParser = JodaDateTimeFormatter.ofPattern(this.pattern);
    }
    return this.jodaParser;
  }

  static readonly ISO_LOCAL_DATE = JodaDateTimeFormatter.ISO_LOCAL_DATE;
  static readonly ISO_LOCAL_DATE_TIME = JodaDateTimeFormatter.ISO_LOCAL_DATE_TIME;
  static readonly ISO_LOCAL_TIME = JodaDateTimeFormatter.ISO_LOCAL_TIME;
  static readonly ISO_INSTANT = JodaDateTimeFormatter.ISO_INSTANT;
}

// js-joda's `LocalDate.format(f)` does `requireInstance(f, DateTimeFormatter)`; make ours pass that check
// while keeping our own `format`/`parse` (defined on our prototype, found first).
Object.setPrototypeOf(DateTimeFormatter.prototype, JodaDateTimeFormatter.prototype);
