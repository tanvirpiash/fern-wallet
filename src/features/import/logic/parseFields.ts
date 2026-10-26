/**
 * Manual CSV import: parses one CSV value into a transaction field (Kotlin `ParseFields.kt`). Every parser returns
 * `null` when the value doesn't parse. Number and date parsing keep the Java semantics (`DecimalFormat.parse`,
 * `@fern/core/time/dateTimeFormatter`), so the same files import the same way.
 */
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { DateTimeFormatter } from '@fern/core/time/dateTimeFormatter';
import { Decimal } from 'decimal.js';
import { isNotBlank, toDoubleOrNull } from '@fern/core/text';
import { DateTimeParseException, type Instant, LocalDateTime } from '@js-joda/core';
import { toLocalDateTime, toUTC } from '@fern/core/time/clock';
import { flexibleDigits, parseCsvDate, parseMoment } from './csvDates';
import { type ColumnMapping, type CsvRow, DateMetadata, type TrnTypeMetadata } from './columnMapping';

// region Parse amount
/** The multipliers the mapping screen offers (metadata); anything else is 1. */
const MULTIPLIERS = new Set([-10_000, -1_000, -100, -10, 10, 100, 1_000, 10_000]);

/**
 * A CSV amount as a positive number (manual mapping): currency symbols / codes, signs and parentheses are ignored,
 * the decimal separator is recognized (`normalizeNumberText`: "1,234.56", "1.234,56", "12,50", "1 234,56") and the
 * multiplier is applied as a decimal shift (3 × 0.1 = 0.3). Null without a number.
 *
 * Departs from Kotlin, which dropped every ',' and read ' ' as '.': "12,50" became 1250, "1.234,56" 1.23456 and
 * "€ 12.00" 0.12.
 */
export function parseAmount(
  value: string,
  metadata: number, // a broken multiplier
): number | null {
  return tryParse(() => {
    const number = parsePositiveDecimal(value);
    if (number == null) return null;
    const multiplier = MULTIPLIERS.has(metadata) ? metadata : 1;
    const shifted = multiplier < 0 ? number.dividedBy(-multiplier) : number.times(multiplier);
    return Math.abs(shifted.toNumber());
  });
}

function parsePositiveDecimal(string: string): Decimal | null {
  // keep the digits and separators; signs, parentheses, currency symbols / codes go
  const numberPart = [...string]
    .map((it) => (isDigit(it) ? it : SEPARATOR.test(it) ? it : ' '))
    .join('')
    .trim();
  const normalized = normalizeNumberText(numberPart);
  if (normalized != null) return new Decimal(normalized);
  // not one number (e.g. "12.50  1.00"): the first one, like Kotlin's `NumberFormat.parse`
  const first = /^\d+(\.\d+)?/.exec(numberPart.replace(/[^\d.]+/g, ' ').trim());
  return first != null ? new Decimal(first[0]) : null;
}

/** a decimal / grouping separator: '.', ',', an apostrophe or a space (incl. NBSP / narrow NBSP) */
const SEPARATOR = /^[.,'’\s]$/u;

/**
 * A number text with grouping separators as a plain decimal ("1,234.56" / "1.234,56" / "1 234,56" / "1'234.56" /
 * "12,50" → "1234.56" / "1234.56" / "1234.56" / "1234.56" / "12.50"), keeping a leading sign; null when the text is not
 * just a number. With both '.' and ',' the last one is the decimal separator; a single ',' / space followed by exactly
 * 3 digits (after a non-zero integer part) groups thousands, any other single ',' / space is the decimal separator
 * (BudgetBakers' "-12,50" arrives as "-12 50"); a single '.' is always decimal; a separator that occurs more than once
 * groups (the last one is decimal when not followed by 3 digits).
 */
export function normalizeNumberText(text: string): string | null {
  let t = text.trim();
  let sign = '';
  if (t.startsWith('-') || t.startsWith('+')) {
    sign = t.charAt(0);
    t = t.slice(1).trim();
  }
  const tokens = t.match(/\d+|[.,'’]|\s+/gu);
  if (tokens == null || tokens.join('') !== t || !/\d/.test(t)) return null;
  // digit groups and the separators between them (a separator at the start = no integer digits)
  const groups: string[] = [];
  const seps: SeparatorKind[] = [];
  let expectDigits = true;
  for (const token of tokens) {
    const isDigits = /^\d/.test(token);
    if (isDigits !== expectDigits) {
      if (!isDigits && groups.length === 0) {
        groups.push('');
        seps.push(kindOf(token));
        continue;
      }
      return null;
    }
    if (isDigits) groups.push(token);
    else seps.push(kindOf(token));
    expectDigits = !isDigits;
  }
  if (seps.length === groups.length) seps.pop(); // a trailing separator ("12.")
  if (seps.length === 0) return sign + groups[0];

  const decimalIndex = decimalSeparatorIndex(seps, groups);
  if (decimalIndex === undefined) return null;
  const intDigits = groups.slice(0, decimalIndex == null ? groups.length : decimalIndex + 1).join('');
  const fraction = decimalIndex == null ? '' : groups.slice(decimalIndex + 1).join('');
  return sign + (intDigits === '' ? '0' : intDigits) + (fraction !== '' ? `.${fraction}` : '');
}

type SeparatorKind = '.' | ',' | ' ';

function kindOf(token: string): SeparatorKind {
  return token === '.' || token === ',' ? token : ' ';
}

/** The index (in `seps`) of the decimal separator, null = none (all grouping), undefined = not a valid number. */
function decimalSeparatorIndex(seps: readonly SeparatorKind[], groups: readonly string[]): number | null | undefined {
  const last = (kind: SeparatorKind): number => seps.lastIndexOf(kind);
  const count = (kind: SeparatorKind): number => seps.filter((it) => it === kind).length;
  const digitsAfter = (i: number): number => groups[i + 1]?.length ?? 0;

  if (count('.') > 0 && count(',') > 0) {
    const decimal = Math.max(last('.'), last(','));
    // the decimal separator occurs once and comes last
    return count(seps[decimal]) === 1 && decimal === seps.length - 1 ? decimal : undefined;
  }
  const kind: SeparatorKind = count('.') > 0 ? '.' : count(',') > 0 ? ',' : ' ';
  // spaces / apostrophes group when there is a '.' or ','
  if (kind !== ' ' && seps.slice(last(kind) + 1).length > 0) return undefined;
  const at = last(kind);
  if (count(kind) > 1) return digitsAfter(at) === 3 ? null : at;
  if (kind === '.') return at;
  const integerPart = groups.slice(0, at + 1).join('');
  const groupsThousands = digitsAfter(at) === 3 && integerPart !== '' && !/^0+$/.test(integerPart);
  return groupsThousands ? null : at;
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
