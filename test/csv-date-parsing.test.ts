/**
 * Regression test (not a Kotlin port): date parsing of the CSV importer's two row mappers with
 * `@fern/core/time/dateTimeFormatter` (`src/features/import/logic`).
 *
 * - Manual column mapping (Kotlin `CSVImporterV2`; `parseFields.ts` `parseDate`) tries `possibleDateFormats` (with
 *   `MMM`).
 * - App exports (Kotlin `CSVImporter`; `csvImporter.ts` `mapDate`) try 12/24-h patterns (with `a`), date-only
 *   patterns and the ISO/RFC-1123 formatters. `mapDate` is private, so its parse calls are replayed here verbatim
 *   (pattern lists copied from the Kotlin source).
 *
 * Expectations follow java.time with `Locale.getDefault()` = en-US (`test/stubs/expo-localization.ts`):
 * `ofPattern` formatters parse strictly and case-sensitively with `ResolverStyle.SMART`.
 *
 * Fern changes to the manual mapping (`./csvDates`, 2026-10-25): a date without time is 12:00 (Kotlin: 00:00), ISO
 * timestamps parse (with an offset: that moment; the app zone is pinned to UTC here), single-digit days / months
 * parse, impossible days don't (STRICT).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetClock, setClock } from '@fern/core/time/clock';
import { parseCsv } from '@fern/core/csv/opencsv';
import { DateMetadata, type ColumnMapping, type CsvRow } from '@fern/features/import/logic/columnMapping';
import { extractValue, parseDateLocal as parseDate } from '@fern/features/import/logic/parseFields';
import { parseStatus } from '@fern/features/import/logic/parseStatus';
import { DateTimeFormatter } from '@fern/core/time/dateTimeFormatter';
import { Locale } from '@fern/core/i18n/locale';
import { DateTimeParseException, LocalDate, LocalDateTime, ZoneOffset } from '@js-joda/core';

/** CSVImporterV2 `possibleDateFormats(DateMetadata.DateFirst)` */
const V2_DATE_FIRST = [
  'dd/MM/yyyy HH:mm:ss',
  'dd-MM-yyyy HH:mm:ss',
  'dd/MM/yyyy H:mm',
  'dd-MM-yyyy H:mm',
  'dd/MM/yyyy HH:mm',
  'dd-MM-yyyy HH:mm',
  'dd/MM/yyyy',
  'dd-MM-yyyy',
  'd MMM yyyy HH:mm:ss',
  'd MMM yyyy H:mm',
  'd MMM yyyy HH:mm',
  'd MMM yyyy',
  'dd MMM yyyy',
  'yyyy/dd/MM HH:mm:ss',
  'yyyy-dd-MM HH:mm:ss',
  'yyyy/dd/MM H:mm',
  'yyyy-dd-MM H:mm',
  'yyyy/dd/MM HH:mm',
  'yyyy-dd-MM HH:mm',
  'yyyy/dd/MM',
  'yyyy-dd-MM',
  'yyyy d MMM HH:mm:ss',
  'yyyy d MMM H:mm',
  'yyyy d MMM HH:mm',
  'yyyy d MMM',
  'yyyy dd MMM',
];

/** CSVImporterV2 `possibleDateFormats(DateMetadata.MonthFirst)` */
const V2_MONTH_FIRST = [
  'MM/dd/yyyy HH:mm:ss',
  'MM-dd-yyyy HH:mm:ss',
  'MM/dd/yyyy H:mm',
  'MM-dd-yyyy H:mm',
  'MM/dd/yyyy HH:mm',
  'MM-dd-yyyy HH:mm',
  'MM/dd/yyyy',
  'MM-dd-yyyy',
  'MMM d yyyy HH:mm:ss',
  'MMM d yyyy H:mm',
  'MMM d yyyy HH:mm',
  'MMM d yyyy',
  'MMM dd yyyy',
  'yyyy/MM/dd HH:mm:ss',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy/MM/dd H:mm',
  'yyyy-MM-dd H:mm',
  'yyyy/MM/dd HH:mm',
  'yyyy-MM-dd HH:mm',
  'yyyy/MM/dd',
  'yyyy-MM-dd',
  'yyyy MMM d HH:mm:ss',
  'yyyy MMM d H:mm',
  'yyyy MMM d HH:mm',
  'yyyy MMM d',
  'yyyy MMM dd',
];

/** Legacy `CSVImporter.mapDate` `supportedPatterns` (parsed with `LocalDateTime.parse`). */
const LEGACY_DATE_TIME = [
  'dd/MM/yyyy HH:mm',
  'dd/MM/yyyy HH:mm:ss',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-dd-MM HH:mm:ss',
  'yyyy/MM/dd HH:mm:ss',
  'MM/dd/yyyy HH:mm:ss',
  'dd/MM/yyyy h:mm a',
  'd/M/yyyy HH:mm',
  'd/MM/yyyy HH:mm',
  'dd/M/yyyy HH:mm',
  'dd/MM/yyyy HH:mm',
  'M/d/yyyy HH:mm',
  'M/dd/yyyy HH:mm',
  'MM/d/yyyy HH:mm',
  'MM/dd/yyyy HH:mm',
  'd/M/yyyy h:mm a',
  'd/MM/yyyy h:mm a',
  'dd/M/yyyy h:mm a',
  'dd/MM/yyyy h:mm a',
  'M/d/yyyy h:mm a',
  'M/dd/yyyy h:mm a',
  'MM/d/yyyy h:mm a',
  'MM/dd/yyyy h:mm a',
  'd-M-yyyy HH:mm',
  'd-MM-yyyy HH:mm',
  'dd-M-yyyy HH:mm',
  'dd-MM-yyyy HH:mm',
  'M-d-yyyy HH:mm',
  'M-dd-yyyy HH:mm',
  'MM-d-yyyy HH:mm',
  'MM-dd-yyyy HH:mm',
  'd-M-yyyy h:mm a',
  'd-MM-yyyy h:mm a',
  'dd-M-yyyy h:mm a',
  'dd-MM-yyyy h:mm a',
  'M-d-yyyy h:mm a',
  'M-dd-yyyy h:mm a',
  'MM-d-yyyy h:mm a',
  'MM-dd-yyyy h:mm a',
  'dd-MM-yy H:mm',
  'dd-MM-yy HH:mm',
  'MM-dd-yy H:mm',
  'MM-dd-yy HH:mm',
];

/** Legacy `CSVImporter.mapDate` `supportedDateOnlyPatterns` (parsed with `LocalDate.parse(...).atTime(12, 0)`). */
const LEGACY_DATE_ONLY = ['MM/dd/yyyy', 'yyyy-MM-dd', 'yyyy/MM/dd', 'dd/MM/yyyy'];

/** Day > 12 so no day/month swap of an earlier pattern can match; PM hour to exercise `a`/`h`. */
const SOURCE = LocalDateTime.of(2023, 1, 15, 15, 4, 9);

/** What a pattern keeps of SOURCE: seconds only with `s`, time only with an hour field. */
function expectedFor(pattern: string): LocalDateTime {
  if (pattern.includes('s')) return SOURCE;
  if (/[Hh]/.test(pattern)) return SOURCE.withSecond(0);
  return SOURCE.toLocalDate().atStartOfDay();
}

/** The manual mapping's reading: a date without time is 12:00. */
function manualExpectedFor(pattern: string): LocalDateTime {
  return /[Hh]/.test(pattern) ? expectedFor(pattern) : SOURCE.toLocalDate().atTime(12, 0);
}

/** Legacy `parseDateTime` without `convertLocalToUTC` (device-zone dependent, not under test). */
function legacyParseDateTime(text: string, pattern: string): LocalDateTime {
  return LocalDateTime.parse(text, DateTimeFormatter.ofPattern(pattern).toJoda());
}

/** Legacy `parseDateOnly` without `convertLocalToUTC`. */
function legacyParseDateOnly(text: string, pattern: string): LocalDateTime {
  return LocalDate.parse(text, DateTimeFormatter.ofPattern(pattern).toJoda()).atTime(12, 0);
}

/** Legacy `mapDate` ISO fallback: the first formatter that yields a LocalDateTime. */
function legacyParseIso(text: string): LocalDateTime | null {
  const isoFormats = [
    DateTimeFormatter.ISO_DATE_TIME,
    DateTimeFormatter.ISO_INSTANT,
    DateTimeFormatter.ISO_LOCAL_DATE_TIME,
    DateTimeFormatter.ISO_OFFSET_DATE_TIME,
    DateTimeFormatter.ISO_ZONED_DATE_TIME,
    DateTimeFormatter.RFC_1123_DATE_TIME,
  ];
  for (const format of isoFormats) {
    try {
      return LocalDateTime.parse(text, format);
    } catch {
      // ignore
    }
  }
  return null;
}

describe('DateTimeFormatter parses localized text (en-US default locale)', () => {
  it.each([
    ['MMM d, yyyy h:mm a', 'Jan 5, 2023 3:04 PM', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['MMM d, yyyy h:mm a', 'Dec 31, 2021 12:30 AM', LocalDateTime.of(2021, 12, 31, 0, 30)],
    ['MMM d, yyyy h:mm a', 'Sep 1, 2024 12:00 PM', LocalDateTime.of(2024, 9, 1, 12, 0)],
    ['EEEE, MMMM d, yyyy HH:mm', 'Thursday, January 5, 2023 15:04', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['EEE dd-MMM-yyyy HH:mm', 'Thu 05-Jan-2023 15:04', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['LLL d yyyy HH:mm G', 'May 4 2023 07:20 AD', LocalDateTime.of(2023, 5, 4, 7, 20)],
  ])('%s parses "%s"', (pattern, text, expected) => {
    expect(LocalDateTime.parse(text, DateTimeFormatter.ofPattern(pattern).toJoda())).toEqual(expected);
    // `formatter.parse(text, query)` and our formatter passed straight to js-joda behave the same
    expect(DateTimeFormatter.ofPattern(pattern).parse(text, LocalDateTime.FROM)).toEqual(expected);
  });

  it('parses date-only text patterns into LocalDate', () => {
    expect(LocalDate.parse('05-Jan-2023', DateTimeFormatter.ofPattern('dd-MMM-yyyy').toJoda())).toEqual(
      LocalDate.of(2023, 1, 5),
    );
  });

  it('round-trips format → parse for every month, weekday and am/pm', () => {
    const f = DateTimeFormatter.ofPattern('EEE EEEE MMM MMMM d yyyy h:mm a');
    for (let month = 1; month <= 12; month++) {
      for (const hour of [0, 11, 12, 23]) {
        const dt = LocalDateTime.of(2024, month, 3 + month, hour, 7);
        expect(LocalDateTime.parse(f.format(dt), f.toJoda())).toEqual(dt);
      }
    }
  });

  it('is case-sensitive and strict like java.time ofPattern', () => {
    const f = DateTimeFormatter.ofPattern('dd-MMM-yyyy').toJoda();
    expect(() => LocalDate.parse('05-jan-2023', f)).toThrow(DateTimeParseException);
    expect(() => LocalDate.parse('05-JAN-2023', f)).toThrow(DateTimeParseException);
    // MMM is the short form only (strict text style)
    expect(() => LocalDate.parse('05-January-2023', f)).toThrow(DateTimeParseException);
    expect(() =>
      LocalDateTime.parse('05/01/2023 3:04 pm', DateTimeFormatter.ofPattern('dd/MM/yyyy h:mm a').toJoda()),
    ).toThrow(DateTimeParseException);
  });

  it('rejects a weekday that contradicts the date', () => {
    const f = DateTimeFormatter.ofPattern('EEE, MMM d yyyy').toJoda();
    expect(() => LocalDate.parse('Fri, Jan 5 2023', f)).toThrow(DateTimeParseException);
  });

  it('uses the formatter locale (same texts as format)', () => {
    const de = DateTimeFormatter.ofPattern('d. MMMM yyyy', Locale.GERMAN);
    expect(LocalDate.parse('5. März 2023', de.toJoda())).toEqual(LocalDate.of(2023, 3, 5));
    const ru = DateTimeFormatter.ofPattern('d MMMM yyyy', new Locale('ru'));
    // format-context (genitive) month name, like java.time's MMMM
    expect(ru.format(LocalDate.of(2023, 1, 5))).toEqual('5 января 2023');
    expect(LocalDate.parse('5 января 2023', ru.toJoda())).toEqual(LocalDate.of(2023, 1, 5));
  });
});

describe('manual mapping parseDate (Kotlin CSVImporterV2)', () => {
  beforeAll(() => setClock({ zone: ZoneOffset.UTC }));
  afterAll(() => resetClock());

  describe.each([
    [DateMetadata.DateFirst, V2_DATE_FIRST],
    [DateMetadata.MonthFirst, V2_MONTH_FIRST],
  ])('%s', (metadata, patterns) => {
    it.each(patterns)('parses a sample of "%s"', (pattern) => {
      // given
      const sample = DateTimeFormatter.ofPattern(pattern).format(SOURCE);

      // when
      const parsed = parseDate(sample, metadata);

      // then
      expect(parsed).toEqual(manualExpectedFor(pattern));
    });
  });

  it.each([
    ['15 Jan 2023', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 15, 12, 0)],
    ['5 Jan 2023 15:04', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['05 Jan 2023 15:04:09', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 5, 15, 4, 9)],
    ['2023 5 Sep', DateMetadata.DateFirst, LocalDateTime.of(2023, 9, 5, 12, 0)],
    ['Jan 5, 2023', DateMetadata.MonthFirst, LocalDateTime.of(2023, 1, 5, 12, 0)], // ',' is cleaned away
    ['Jan 05 2023', DateMetadata.MonthFirst, LocalDateTime.of(2023, 1, 5, 12, 0)],
    ['Dec 31 2021 23:59', DateMetadata.MonthFirst, LocalDateTime.of(2021, 12, 31, 23, 59)],
    ['2023 Mar 7 8:30', DateMetadata.MonthFirst, LocalDateTime.of(2023, 3, 7, 8, 30)],
    // ambiguous numeric dates follow the metadata
    ['2023-01-05 15:04:00', DateMetadata.MonthFirst, LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05 15:04:00', DateMetadata.DateFirst, LocalDateTime.of(2023, 5, 1, 15, 4)],
    ['05/01/2023', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 5, 12, 0)],
    ['05/01/2023', DateMetadata.MonthFirst, LocalDateTime.of(2023, 5, 1, 12, 0)],
    // single digits, ISO timestamps (Kotlin: null)
    ['5/1/2023 9:05', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 5, 9, 5)],
    ['2023-01-05T15:04:00Z', DateMetadata.MonthFirst, LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05T15:04:00', DateMetadata.MonthFirst, LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05T15:04:00+02:00', DateMetadata.DateFirst, LocalDateTime.of(2023, 1, 5, 13, 4)],
    // impossible days (Kotlin: the month's last day)
    ['31/04/2024', DateMetadata.DateFirst, null],
    ['02/29/2023', DateMetadata.MonthFirst, null],
    // no pattern matches these
    ['Jan 5, 2023 3:04 PM', DateMetadata.MonthFirst, null],
    ['05-Jan-2023', DateMetadata.DateFirst, null],
    ['5 jan 2023', DateMetadata.DateFirst, null], // case-sensitive month names
  ])('"%s" (%s) → %s', (value, metadata, expected) => {
    expect(parseDate(value, metadata)).toEqual(expected);
  });

  it('smoke: in-memory CSV with MMM dates, read and parsed like CSVImporterV2', () => {
    // given
    const csv = [
      'Date,Title,Amount,Type',
      '"Jan 15, 2023",Coffee,3.50,Expense',
      'Feb 3 2023 14:05,Salary,1000,Income',
      '2023 Mar 7,Book,12,Expense',
      'not a date,Broken,1,Expense',
    ].join('\n');
    const rows: CsvRow[] = parseCsv(csv).map((values) => ({ values }));
    const dateMapping: ColumnMapping<DateMetadata> = {
      appColumn: 'Date',
      helpInfo: '',
      name: 'Date',
      index: 0,
      metadata: DateMetadata.MonthFirst,
      required: true,
    };

    // when
    const dates = rows.slice(1).map((row) => parseDate(extractValue(row, dateMapping), dateMapping.metadata));
    const status = parseStatus(rows.slice(1), dateMapping, parseDate);

    // then
    expect(dates).toEqual([
      LocalDateTime.of(2023, 1, 15, 12, 0),
      LocalDateTime.of(2023, 2, 3, 14, 5),
      LocalDateTime.of(2023, 3, 7, 12, 0),
      null,
    ]);
    expect(status.success).toBe(true);
    expect(status.sampleValues).toEqual(['2023-01-15T12:00', '2023-02-03T14:05', '2023-03-07T12:00']);
  });
});

describe('app export mapDate patterns (Kotlin CSVImporter)', () => {
  it.each(LEGACY_DATE_TIME)('parses a sample of "%s"', (pattern) => {
    // given
    const sample = DateTimeFormatter.ofPattern(pattern).format(SOURCE);

    // when
    const parsed = legacyParseDateTime(sample, pattern);

    // then
    expect(parsed).toEqual(expectedFor(pattern));
  });

  it.each(LEGACY_DATE_ONLY)('parses a date-only sample of "%s"', (pattern) => {
    const sample = DateTimeFormatter.ofPattern(pattern).format(SOURCE);
    expect(legacyParseDateOnly(sample, pattern)).toEqual(SOURCE.toLocalDate().atTime(12, 0));
  });

  it.each([
    ['dd/MM/yyyy h:mm a', '05/01/2023 3:04 PM', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['dd/MM/yyyy h:mm a', '05/01/2023 12:15 AM', LocalDateTime.of(2023, 1, 5, 0, 15)],
    ['M/d/yyyy h:mm a', '1/5/2023 11:59 PM', LocalDateTime.of(2023, 1, 5, 23, 59)],
    ['d-M-yyyy h:mm a', '5-1-2023 9:00 AM', LocalDateTime.of(2023, 1, 5, 9, 0)],
    ['dd-MM-yy HH:mm', '05-01-23 15:04', LocalDateTime.of(2023, 1, 5, 15, 4)],
  ])('%s parses "%s"', (pattern, text, expected) => {
    expect(legacyParseDateTime(text, pattern)).toEqual(expected);
  });

  it.each([
    ['2023-01-05T15:04:00Z', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05T15:04:00', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05T15:04:00.123', LocalDateTime.of(2023, 1, 5, 15, 4, 0, 123_000_000)],
    ['2023-01-05T15:04:00+02:00', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['2023-01-05T15:04:00+01:00[Europe/Paris]', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['Thu, 5 Jan 2023 15:04:00 GMT', LocalDateTime.of(2023, 1, 5, 15, 4)],
    ['thu, 05 JAN 2023 15:04 +0200', LocalDateTime.of(2023, 1, 5, 15, 4)], // RFC 1123 is case-insensitive
    ['5 Jan 2023 15:04:09 -0500', LocalDateTime.of(2023, 1, 5, 15, 4, 9)],
    ['Fri, 5 Jan 2023 15:04:00 GMT', null], // wrong weekday
    ['2023-01-05', null],
  ])('ISO/RFC fallback "%s" → %s', (text, expected) => {
    expect(legacyParseIso(text)).toEqual(expected);
  });

  it('ISO formatters behave like java.time on their own', () => {
    const text = '2023-01-05T15:04:00+01:00[Europe/Paris]';
    expect(LocalDateTime.parse(text, DateTimeFormatter.ISO_ZONED_DATE_TIME)).toEqual(
      LocalDateTime.of(2023, 1, 5, 15, 4),
    );
    expect(() => LocalDateTime.parse(text, DateTimeFormatter.ISO_OFFSET_DATE_TIME)).toThrow(DateTimeParseException);
    expect(() => LocalDateTime.parse('2023-01-05T15:04:00Z', DateTimeFormatter.ISO_INSTANT)).toThrow(
      DateTimeParseException,
    );
    expect(() => LocalDateTime.parse('2023-01-05T15:04:00Z', DateTimeFormatter.ISO_LOCAL_DATE_TIME)).toThrow(
      DateTimeParseException,
    );
  });
});
