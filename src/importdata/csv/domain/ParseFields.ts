import { TransactionType } from '@ivy/base/model/TransactionType';
import { isNotBlank, toDoubleOrNull } from '@ivy/kotlin/Kotlin';
import { DecimalFormat, NumberFormat } from '@ivy/java/text';
import { DateTimeFormatter, DateTimeParseException, LocalDate, LocalDateTime } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';
import { type CSVRow, type ColumnMapping, DateMetadata, type TrnTypeMetadata } from '../CSVState';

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
  const cleanedString = [
    ...string
      .replaceAll('-', '')
      .replaceAll(' ', '.'),
  ]
    .filter((it) => isDigit(it) || it === '.')
    .join('');

  const numberFormat = NumberFormat.getInstance(Locale.US);
  if (numberFormat instanceof DecimalFormat) {
    try {
      numberFormat.applyPattern('#,###.##');
      const parsedNumber = numberFormat.parse(cleanedString);
      if (parsedNumber != null) {
        return parsedNumber;
      }
    } catch {
      // ignored
    }
  }

  return toDoubleOrNull(cleanedString) ?? toDoubleOrNull(string);
}
// endregion

export function parseTransactionType(
  value: string,
  metadata: TrnTypeMetadata,
): TransactionType | null {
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

export function parseDate(
  value: string,
  metadata: DateMetadata,
): LocalDateTime | null {
  return tryParse(() => {
    const cleanedValue = [...value]
      .filter((it) => isLetterOrDigit(it) || it === '-' || it === '/' || it === ':' || it === ' ')
      .join('');

    const possibleFormats = possibleDateFormats(metadata);
    if (lastSuccessfulFormat != null) {
      try {
        return LocalDateTime.parse(
          cleanedValue,
          DateTimeFormatter.ofPattern(lastSuccessfulFormat).toJoda(),
        );
      } catch (e) {
        if (!isDateTimeParseException(e)) throw e;
        // Ignore and continue trying other formats
        lastSuccessfulFormat = null;
      }
    }
    for (const format of possibleFormats) {
      try {
        return LocalDateTime.parse(cleanedValue, DateTimeFormatter.ofPattern(format).toJoda());
      } catch (e) {
        if (!isDateTimeParseException(e)) throw e;
        // Ignore and continue trying other formats
        try {
          return LocalDate.parse(cleanedValue, DateTimeFormatter.ofPattern(format).toJoda())
            .atStartOfDay();
        } catch (e2) {
          if (!isDateTimeParseException(e2)) throw e2;
          // Ignore and continue trying other formats
        }
      }
    }
    return null;
  });
}

/**
 * `catch (e: DateTimeParseException)`.
 * NOTE(port): js-joda core can't build text patterns (`MMM`) without its locale plugin and throws an
 * `IllegalArgumentException` at `ofPattern`. Java builds them fine and just fails to parse non-matching
 * input, so that error is treated as a parse failure here to keep trying the remaining formats.
 * (Month names like "Jan" therefore aren't recognized in the Expo app.)
 */
function isDateTimeParseException(e: unknown): boolean {
  if (e instanceof DateTimeParseException) return true;
  return e instanceof Error && e.message.includes('use @js-joda/locale plugin');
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

export function parseAccount(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseAccountCurrency(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseToAccount(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseToAccountCurrency(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseCategory(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseTitle(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function parseDescription(
  value: string,
  _metadata: void,
): string | null {
  return notBlankTrimmedString(value);
}

export function extractValue<M>(
  self: CSVRow,
  mapping: ColumnMapping<M>,
): string {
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
