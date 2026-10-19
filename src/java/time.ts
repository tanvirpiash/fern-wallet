/**
 * `java.time.*` -> `@js-joda/core` (a faithful port of java.time). Import java.time types from here:
 *
 *   import java.time.LocalDateTime       -> import { LocalDateTime } from '@ivy/java/time'
 *   DateTimeFormatter.ofPattern(p, loc)  -> DateTimeFormatter.ofPattern(p, loc)   (locale-aware text, see below)
 *
 * js-joda's core `DateTimeFormatter` can't print or parse localized text fields (MMM, EEEE, a, G) without its
 * CLDR locale packages, so `DateTimeFormatter` here is a drop-in that formats text fields through
 * `Intl` (Hermes) and parses with a js-joda formatter whose text fields match the same `Intl` names
 * (see `LocalizedTextPrinterParser`); numeric fields, adjacent-value parsing and resolving stay js-joda's.
 */
import '@js-joda/timezone';
import {
  ChronoField,
  DateTimeFormatter as JodaDateTimeFormatter,
  DateTimeFormatterBuilder,
  IllegalArgumentException,
  IsoChronology,
  ResolverStyle,
  SignStyle,
  TextStyle,
  type TemporalAccessor,
  type TemporalField,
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

type NameKind = 'month' | 'monthStandalone' | 'weekday' | 'ampm' | 'era';

const EN_NAMES = {
  month: [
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
  ],
  weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ampm: ['AM', 'PM'],
  era: ['BC', 'AD'],
};

/**
 * Localized text of a field, indexed like Java's field value (month 0 = January, weekday 0 = Monday,
 * ampm 0 = AM, era 0 = BC). `month` is the format form (`MMM`, e.g. Russian genitive "января"),
 * `monthStandalone` the stand-alone form (`LLL`, "январь"), like Java's TextStyle vs. *_STANDALONE.
 */
function names(locale: Locale, kind: NameKind, width: 'long' | 'short' | 'narrow'): string[] {
  const tag = locale.toLanguageTag() || 'en';
  const key = `${tag}|${kind}|${width}`;
  const cached = nameCache.get(key);
  if (cached) return cached;
  let result: string[];
  try {
    if (kind === 'month') {
      // The month as it appears next to a day number (CLDR "format" context).
      const f = new Intl.DateTimeFormat(tag, { day: 'numeric', month: width, timeZone: 'UTC' });
      const standalone = names(locale, 'monthStandalone', width);
      result = Array.from(
        { length: 12 },
        (_, m) =>
          f.formatToParts(new Date(Date.UTC(2021, m, 15))).find((p) => p.type === 'month')?.value ?? standalone[m],
      );
    } else if (kind === 'monthStandalone') {
      const f = new Intl.DateTimeFormat(tag, { month: width, timeZone: 'UTC' });
      result = Array.from({ length: 12 }, (_, m) => f.format(new Date(Date.UTC(2021, m, 15))));
    } else if (kind === 'weekday') {
      // index 0 = Monday (ISO, like DayOfWeek.MONDAY.value - 1); 2021-03-01 was a Monday
      const f = new Intl.DateTimeFormat(tag, { weekday: width, timeZone: 'UTC' });
      result = Array.from({ length: 7 }, (_, d) => f.format(new Date(Date.UTC(2021, 2, 1 + d))));
    } else if (kind === 'era') {
      const f = new Intl.DateTimeFormat(tag, { era: width, year: 'numeric', timeZone: 'UTC' });
      const part = (year: number, fallback: string) => {
        const d = new Date(Date.UTC(2021, 0, 15));
        d.setUTCFullYear(year);
        return f.formatToParts(d).find((p) => p.type === 'era')?.value ?? fallback;
      };
      result = [part(-100, 'BC'), part(2021, 'AD')];
    } else {
      const f = new Intl.DateTimeFormat(tag, { hour: 'numeric', hour12: true, timeZone: 'UTC' });
      const part = (h: number) =>
        f.formatToParts(new Date(Date.UTC(2021, 0, 1, h))).find((p) => p.type === 'dayPeriod')?.value ??
        (h < 12 ? 'AM' : 'PM');
      result = [part(9), part(21)];
    }
  } catch {
    const en = EN_NAMES[kind === 'monthStandalone' ? 'month' : kind];
    result =
      width === 'long' || kind === 'ampm' || kind === 'era'
        ? en
        : en.map((it) => it.slice(0, width === 'short' ? 3 : 1));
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
      const kind = letter === 'M' ? 'month' : 'monthStandalone';
      if (count === 3) return names(locale, kind, 'short')[m - 1];
      if (count === 4) return names(locale, kind, 'long')[m - 1];
      return names(locale, kind, 'narrow')[m - 1];
    }
    case 'G': {
      const era = get(t, ChronoField.ERA);
      if (count <= 3) return names(locale, 'era', 'short')[era];
      if (count === 4) return names(locale, 'era', 'long')[era];
      return names(locale, 'era', 'narrow')[era];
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

// region Parsing of text fields
/** The subset of js-joda's (internal) parse/print contexts a printer-parser uses. */
interface JodaParseContext {
  isStrict(): boolean;
  subSequenceEquals(cs1: string, offset1: number, cs2: string, offset2: number, length: number): boolean;
  setParsedField(field: TemporalField, value: number, errorPos: number, successPos: number): number;
}

interface JodaPrintContext {
  getValue(field: TemporalField): number | null;
}

interface JodaStringBuilder {
  append(text: string): unknown;
}

/** Text → field value, in Java's `DateTimeTextProvider` parse order (longest text first). */
type TextLookup = ReadonlyArray<readonly [string, number]>;

function toLookup(texts: ReadonlyArray<readonly [number, string]>): TextLookup {
  // Like Java's LocaleStore: an ambiguous text (e.g. narrow "J") keeps the last value it was put with.
  const byText = new Map<string, number>();
  for (const [value, text] of texts) byText.set(text, value);
  return [...byText.entries()].sort((a, b) => b[0].length - a[0].length);
}

function textStyleWidth(style: TextStyle): 'long' | 'short' | 'narrow' {
  const normal = style.asNormal();
  if (normal.equals(TextStyle.FULL)) return 'long';
  if (normal.equals(TextStyle.NARROW)) return 'narrow';
  return 'short';
}

/** Localized texts of `field` for `style`, or null if the field has no text (Java falls back to numbers). */
function fieldTexts(
  field: TemporalField,
  style: TextStyle,
  locale: Locale,
): ReadonlyArray<readonly [number, string]> | null {
  const width = textStyleWidth(style);
  if (field === ChronoField.MONTH_OF_YEAR) {
    return names(locale, style.isStandalone() ? 'monthStandalone' : 'month', width).map(
      (it, i) => [i + 1, it] as const,
    );
  }
  if (field === ChronoField.DAY_OF_WEEK) {
    return names(locale, 'weekday', width).map((it, i) => [i + 1, it] as const);
  }
  if (field === ChronoField.AMPM_OF_DAY) {
    return names(locale, 'ampm', 'short').map((it, i) => [i, it] as const);
  }
  if (field === ChronoField.ERA) {
    return names(locale, 'era', width).map((it, i) => [i, it] as const);
  }
  return null;
}

const ALL_TEXT_STYLES = [
  TextStyle.FULL,
  TextStyle.FULL_STANDALONE,
  TextStyle.SHORT,
  TextStyle.SHORT_STANDALONE,
  TextStyle.NARROW,
  TextStyle.NARROW_STANDALONE,
];

/**
 * `java.time.format.DateTimeFormatterBuilder.TextPrinterParser` for js-joda: prints/parses a field as text.
 * Parsing matches the texts longest-first through the context (so `parseCaseInsensitive()` applies). In strict
 * mode (the default of `ofPattern`) only the formatter's own style matches; in lenient mode every style matches
 * and, like Java, plain digits are accepted as a fallback.
 */
class TextPrinterParser {
  constructor(
    private readonly field: TemporalField,
    private readonly strictLookup: TextLookup,
    private readonly lenientLookup: () => TextLookup,
    private readonly valueText: (value: number) => string | undefined,
  ) {}

  print(context: JodaPrintContext, buf: JodaStringBuilder): boolean {
    const value = context.getValue(this.field);
    if (value == null) return false;
    buf.append(this.valueText(value) ?? String(value));
    return true;
  }

  parse(context: JodaParseContext, text: string, position: number): number {
    if (position < 0 || position > text.length) {
      throw new IllegalArgumentException(`IndexOutOfBoundsException: ${position}`);
    }
    const lookup = context.isStrict() ? this.strictLookup : this.lenientLookup();
    for (const [itText, value] of lookup) {
      if (context.subSequenceEquals(itText, 0, text, position, itText.length)) {
        return context.setParsedField(this.field, value, position, position + itText.length);
      }
    }
    if (context.isStrict()) return ~position;
    // Java: `numberPrinterParser().parse(...)` (appendValue(field, 1, 19, NORMAL)) — unsigned digits here.
    let end = position;
    while (end < text.length && end - position < 19 && text[end] >= '0' && text[end] <= '9') end++;
    if (end === position) return ~position;
    return context.setParsedField(this.field, Number(text.slice(position, end)), position, end);
  }

  toString(): string {
    return `Text(${this.field.toString()})`;
  }
}

function localizedTextParser(field: TemporalField, style: TextStyle, locale: Locale): TextPrinterParser {
  const texts = fieldTexts(field, style, locale);
  if (texts == null) {
    throw new IllegalArgumentException(`Pattern using (localized) text not supported for ${field.toString()}`);
  }
  let lenient: TextLookup | null = null;
  return new TextPrinterParser(
    field,
    toLookup(texts),
    () => (lenient ??= toLookup(ALL_TEXT_STYLES.flatMap((it) => fieldTexts(field, it, locale) ?? []))),
    (value) => texts.find(([v]) => v === value)?.[1],
  );
}

type Builder = DateTimeFormatterBuilder & {
  appendText(field: TemporalField, styleOrMap: TextStyle | ReadonlyMap<number, string>): Builder;
  _appendInternal(pp: unknown): number;
};

/**
 * A js-joda `DateTimeFormatterBuilder` whose `appendText` (used by `appendPattern` for MMM/MMMM/LLL/EEE/a/G…)
 * is implemented with `Intl` names for `locale`, or with a fixed value → text map like Java's
 * `appendText(field, Map)`. Instance-level override: js-joda's shared prototype stays untouched.
 */
function textBuilder(locale: Locale): Builder {
  const builder = new DateTimeFormatterBuilder() as Builder;
  builder.appendText = (field, styleOrMap) => {
    if (styleOrMap instanceof TextStyle) {
      builder._appendInternal(localizedTextParser(field, styleOrMap, locale));
    } else {
      const texts = [...styleOrMap.entries()];
      const lookup = toLookup(texts);
      builder._appendInternal(
        new TextPrinterParser(
          field,
          lookup,
          () => lookup,
          (value) => styleOrMap.get(value),
        ),
      );
    }
    return builder;
  };
  return builder;
}

/** `DateTimeFormatter.ofPattern(pattern, locale)` as a js-joda formatter able to parse localized text. */
function jodaPatternFormatter(pattern: string, locale: Locale): JodaDateTimeFormatter {
  return textBuilder(locale).appendPattern(pattern).toFormatter(ResolverStyle.SMART);
}

/**
 * `DateTimeFormatter.ISO_DATE_TIME`. js-joda's lacks Java's optional `[zone]` suffix after the offset
 * (`2011-12-03T10:15:30+01:00[Europe/Paris]`), so it is rebuilt like Java's.
 */
function isoDateTime(): JodaDateTimeFormatter {
  return new DateTimeFormatterBuilder()
    .append(JodaDateTimeFormatter.ISO_LOCAL_DATE_TIME)
    .optionalStart()
    .appendOffsetId()
    .optionalStart()
    .appendLiteral('[')
    .parseCaseSensitive()
    .appendZoneId()
    .appendLiteral(']')
    .toFormatter(ResolverStyle.STRICT)
    .withChronology(IsoChronology.INSTANCE);
}

/** `DateTimeFormatter.RFC_1123_DATE_TIME` (fixed English texts, case-insensitive, lenient — as in Java). */
function rfc1123DateTime(): JodaDateTimeFormatter {
  const dow = new Map(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((it, i) => [i + 1, it] as const));
  const moy = new Map(
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
      (it, i) => [i + 1, it] as const,
    ),
  );
  const b = textBuilder(Locale.ENGLISH);
  b.parseCaseInsensitive().parseLenient().optionalStart();
  b.appendText(ChronoField.DAY_OF_WEEK, dow);
  b.appendLiteral(', ')
    .optionalEnd()
    .appendValue(ChronoField.DAY_OF_MONTH, 1, 2, SignStyle.NOT_NEGATIVE)
    .appendLiteral(' ');
  b.appendText(ChronoField.MONTH_OF_YEAR, moy);
  return b
    .appendLiteral(' ')
    .appendValue(ChronoField.YEAR, 4) // 2 digit year not handled
    .appendLiteral(' ')
    .appendValue(ChronoField.HOUR_OF_DAY, 2)
    .appendLiteral(':')
    .appendValue(ChronoField.MINUTE_OF_HOUR, 2)
    .optionalStart()
    .appendLiteral(':')
    .appendValue(ChronoField.SECOND_OF_MINUTE, 2)
    .optionalEnd()
    .appendLiteral(' ')
    .appendOffset('+HHMM', 'GMT') // should handle UT/Z/EST/EDT/CST/CDT/MST/MDT/PST/MDT
    .toFormatter(ResolverStyle.SMART);
}
// endregion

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

  /**
   * Java `DateTimeFormatter.parse(text, query)`: js-joda parsing (strict, case-sensitive, `ResolverStyle.SMART`,
   * like `ofPattern`) where text fields (MMM, MMMM, LLL, EEE, EEEE, a, G) match the `Intl` names of the
   * formatter's locale (default: `Locale.getDefault()` when first used), i.e. the same texts `format` prints.
   * Throws `DateTimeParseException` on mismatch.
   */
  parse<T>(text: string, query: TemporalQuery<T>): T {
    return this.toJoda().parse(text, query);
  }

  /** For APIs that require a real js-joda formatter (e.g. `LocalDate.parse(text, f)`); parses like `parse`. */
  toJoda(): JodaDateTimeFormatter {
    if (!this.jodaParser) {
      if (this.intlOptions) {
        throw new IllegalArgumentException('Parsing with a localized (FormatStyle) formatter is not supported');
      }
      this.jodaParser = jodaPatternFormatter(this.pattern, this.locale ?? Locale.getDefault());
    }
    return this.jodaParser;
  }

  static readonly ISO_LOCAL_DATE = JodaDateTimeFormatter.ISO_LOCAL_DATE;
  static readonly ISO_LOCAL_DATE_TIME = JodaDateTimeFormatter.ISO_LOCAL_DATE_TIME;
  static readonly ISO_LOCAL_TIME = JodaDateTimeFormatter.ISO_LOCAL_TIME;
  static readonly ISO_INSTANT = JodaDateTimeFormatter.ISO_INSTANT;
  static readonly ISO_DATE = JodaDateTimeFormatter.ISO_DATE;
  static readonly ISO_TIME = JodaDateTimeFormatter.ISO_TIME;
  static readonly ISO_DATE_TIME: JodaDateTimeFormatter = isoDateTime();
  static readonly ISO_OFFSET_DATE = JodaDateTimeFormatter.ISO_OFFSET_DATE;
  static readonly ISO_OFFSET_TIME = JodaDateTimeFormatter.ISO_OFFSET_TIME;
  static readonly ISO_OFFSET_DATE_TIME = JodaDateTimeFormatter.ISO_OFFSET_DATE_TIME;
  static readonly ISO_ZONED_DATE_TIME = JodaDateTimeFormatter.ISO_ZONED_DATE_TIME;
  static readonly ISO_ORDINAL_DATE = JodaDateTimeFormatter.ISO_ORDINAL_DATE;
  static readonly ISO_WEEK_DATE = JodaDateTimeFormatter.ISO_WEEK_DATE;
  static readonly BASIC_ISO_DATE = JodaDateTimeFormatter.BASIC_ISO_DATE;
  static readonly RFC_1123_DATE_TIME: JodaDateTimeFormatter = rfc1123DateTime();
}

// js-joda's `LocalDate.format(f)` does `requireInstance(f, DateTimeFormatter)`; make ours pass that check
// while keeping our own `format`/`parse` (defined on our prototype, found first).
Object.setPrototypeOf(DateTimeFormatter.prototype, JodaDateTimeFormatter.prototype);
