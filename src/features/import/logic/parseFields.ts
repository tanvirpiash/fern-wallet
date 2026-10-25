/**
 * Manual CSV import: parses one CSV value into a transaction field (Kotlin `ParseFields.kt`). Every parser returns
 * `null` when the value doesn't parse. Number and date parsing keep the Java semantics (`DecimalFormat.parse`,
 * `@ivy/core/time/dateTimeFormatter`), so the same files import the same way.
 */
import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { DateTimeFormatter } from '@ivy/core/time/dateTimeFormatter';
import { isNotBlank, toDoubleOrNull } from '@ivy/core/text';
import { DateTimeParseException, type Instant, LocalDateTime } from '@js-joda/core';
import { toLocalDateTime, toUTC } from '@ivy/core/time/clock';
import { flexibleDigits, parseCsvDate, parseMoment } from './csvDates';
import { type ColumnMapping, type CsvRow, DateMetadata, type TrnTypeMetadata } from './columnMapping';

// region Parse amount
export function parseAmount(
  value: string,
  metadata: number, // a broken multiplier
): number | null {
  return tryParse(() => {
    let multiplier: number;
    switch (metadata) {
      case -10_000:
        multiplier = 0.0001;
        break;
      case -1_000:
        multiplier = 0.001;
        break;
      case -100:
        multiplier = 0.01;
        break;
      case -10:
        multiplier = 0.1;
        break;
      case 10:
        multiplier = 10.0;
        break;
      case 100:
        multiplier = 100.0;
        break;
      case 1_000:
        multiplier = 1_000.0;
        break;
      case 1_0000:
        multiplier = 10_000.0;
        break;
      default:
        multiplier = 1.0;
    }
    const double = parsePositiveDouble(value);
    if (double == null) return null;
    return Math.abs(double * multiplier);
  });
}

function parsePositiveDouble(string: string): number | null {
  const cleanedString = [...string.replaceAll('-', '').replaceAll(' ', '.')]
    .filter((it) => isDigit(it) || it === '.')
    .join('');

  // Kotlin `NumberFormat.getInstance(Locale.US)` with pattern "#,###.##": `parse` reads the longest number at the
  // start (the cleaned text has no grouping separators), failing when there is none
  const parsedNumber = parseFloat(cleanedString);
  if (!Number.isNaN(parsedNumber)) return parsedNumber;

  return toDoubleOrNull(cleanedString) ?? toDoubleOrNull(string);
}
// endregion

export function parseTransactionType(value: string, metadata: TrnTypeMetadata): TransactionType | null {
  function tryMeta(self: string, metaContains: string): boolean {
    return isNotBlank(metaContains) && containsIgnoreCase(self, metaContains.trim());
  }

  return tryParse(() => {
    const cleaned = [...value].filter((it) => isLetterOrDigit(it) || it === '+' || it === '-').join('');
    // with(cleaned) {
    if (tryMeta(cleaned, metadata.expense)) return TransactionType.EXPENSE;
    else if (tryMeta(cleaned, metadata.income)) return TransactionType.INCOME;
    else if (tryMeta(cleaned, metadata.transfer ?? '')) return TransactionType.TRANSFER;
    else if (containsIgnoreCase(cleaned, 'income')) return TransactionType.INCOME;
    else if (containsIgnoreCase(cleaned, 'expense')) return TransactionType.EXPENSE;
    else if (containsIgnoreCase(cleaned, 'transfer')) return TransactionType.TRANSFER;
    else if (isPositive(toDoubleOrNull(cleaned))) return TransactionType.INCOME;
    else if (isNegative(toDoubleOrNull(cleaned))) return TransactionType.EXPENSE;
    else return null;
    // }
  });
}

/** `cleaned.toDoubleOrNull()?.let { it > 0 } == true` */
function isPositive(d: number | null): boolean {
  return d != null && d > 0;
}

/** `cleaned.toDoubleOrNull()?.let { it < 0 } == true` */
function isNegative(d: number | null): boolean {
  return d != null && d < 0;
}

// region Parse Date
// NOTE(port): Kotlin top-level `var`. It is never assigned a non-null value (quirk kept), so the
// "last successful format" fast path never runs.
export let lastSuccessfulFormat: string | null = null;

/**
 * The value as an instant: a timestamp with an offset is that moment, other values are a wall clock in the app zone
 * (ISO "2023-01-15T10:00:00", or the formats of the user's day / month order, single-digit day and month accepted). A
 * date without time is 12:00; an impossible day (31/04, 29/02/2023) doesn't parse. NOTE: Kotlin rejected ISO
 * timestamps and single digits, put a date-only value at 00:00 and moved an impossible day to the month's end.
 */
export function parseDate(value: string, metadata: DateMetadata): Instant | null {
  return tryParse(() => {
    const trimmed = value.trim();
    const moment = parseMoment(trimmed);
    if (moment != null) return moment;
    try {
      return toUTC(LocalDateTime.parse(trimmed, DateTimeFormatter.ISO_LOCAL_DATE_TIME));
    } catch (e) {
      if (!isDateTimeParseException(e)) throw e;
    }

    const cleanedValue = [...value]
      .filter((it) => isLetterOrDigit(it) || it === '-' || it === '/' || it === ':' || it === ' ')
      .join('');

    const possibleFormats = possibleDateFormats(metadata).map(flexibleDigits);
    if (lastSuccessfulFormat != null) {
      try {
        return toUTC(parseCsvDate(cleanedValue, lastSuccessfulFormat));
      } catch (e) {
        if (!isDateTimeParseException(e)) throw e;
        // Ignore and continue trying other formats
        lastSuccessfulFormat = null;
      }
    }
    for (const format of possibleFormats) {
      try {
        return toUTC(parseCsvDate(cleanedValue, format));
      } catch (e) {
        if (!isDateTimeParseException(e)) throw e;
        // Ignore and continue trying other formats
      }
    }
    return null;
  });
}

/** `parseDate` as the wall clock in the app zone (the mapping screen's sample values). */
export function parseDateLocal(value: string, metadata: DateMetadata): LocalDateTime | null {
  const instant = parseDate(value, metadata);
  return instant != null ? toLocalDateTime(instant) : null;
}

/** `catch (e: DateTimeParseException)` */
function isDateTimeParseException(e: unknown): boolean {
  return e instanceof DateTimeParseException;
}

function possibleDateFormats(metadata: DateMetadata): readonly string[] {
  switch (metadata) {
    case DateMetadata.DateFirst:
      return [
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

    case DateMetadata.MonthFirst:
      return [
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
  }
}
// endregion

export function parseAccount(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseAccountCurrency(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseToAccount(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseToAccountCurrency(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseCategory(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseTitle(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function parseDescription(value: string, _metadata: void): string | null {
  return notBlankTrimmedString(value);
}

export function extractValue<M>(self: CsvRow, mapping: ColumnMapping<M>): string {
  // NOTE(port): Kotlin `values[mapping.index]` throws (→ "") when the index is out of bounds.
  const index = mapping.index;
  return index >= 0 && index < self.values.length ? self.values[index] : '';
}

// region Util
function notBlankTrimmedString(value: string): string | null {
  const trimmed = value.trim();
  return isNotBlank(trimmed) ? trimmed : null;
}

function tryParse<T>(block: () => T): T | null {
  try {
    return block();
  } catch {
    return null;
  }
}
// endregion

// NOTE(port): Kotlin `Char.isDigit()` / `Char.isLetterOrDigit()` (Unicode categories).
function isDigit(c: string): boolean {
  return /^\p{Nd}$/u.test(c);
}

function isLetterOrDigit(c: string): boolean {
  return /^[\p{L}\p{Nd}]$/u.test(c);
}

/** `String.contains(other, ignoreCase = true)` */
function containsIgnoreCase(self: string, other: string): boolean {
  return self.toLowerCase().includes(other.toLowerCase());
}
