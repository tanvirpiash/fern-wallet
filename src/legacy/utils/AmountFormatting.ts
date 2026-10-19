import { toBigDecimal } from '@ivy/java/math';
import { DecimalFormat, DecimalFormatSymbols, jFormat } from '@ivy/java/text';
import { doubleToString, isNotBlank, toDoubleOrNull } from '@ivy/kotlin/Kotlin';
import { getOrNull } from '@ivy/kotlin/collections';
import { abs, log10, toInt, truncate } from '@ivy/kotlin/math';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';

export const MILLION = 1000000;
export const N_100K = 100000;
export const THOUSAND = 1000;

/** Kotlin `String.replace(oldValue, newValue)`: replaces every literal occurrence. */
function replaceAll(self: string, oldValue: string, newValue: string): string {
  return self.split(oldValue).join(newValue);
}

export function amountToDoubleOrNull(self: string): number | null {
  return toDoubleOrNull(normalizeAmount(self));
}

export function amountToDouble(self: string): number {
  const normalized = normalizeAmount(self);
  const value = toDoubleOrNull(normalized);
  // NOTE(port): Kotlin `String.toDouble()` throws `NumberFormatException` for invalid input.
  if (value == null) throw new Error(`NumberFormatException: For input string: "${normalized}"`);
  return value;
}

export function normalizeAmount(self: string): string {
  return normalizeDecimalSeparator(removeGroupingSeparator(self));
}

export function normalizeExpression(self: string): string {
  return normalizeDecimalSeparator(removeGroupingSeparator(self));
}

export function removeGroupingSeparator(self: string): string {
  return replaceAll(self, localGroupingSeparator(), '');
}

export function normalizeDecimalSeparator(self: string): string {
  return replaceAll(self, localDecimalSeparator(), '.');
}

export function localDecimalSeparator(): string {
  return DecimalFormatSymbols.getInstance().decimalSeparator;
}

export function localGroupingSeparator(): string {
  return DecimalFormatSymbols.getInstance().groupingSeparator;
}

// Display Formatting
// NOTE(port): the three `Double.format` overloads are one function, dispatched on the argument:
// `format(x, 2)` (digits), `format(x, "USD")` (currency code), `format(x, ivyCurrency)` (IvyCurrency?).
export function format(self: number, digits: number): string;
export function format(self: number, currencyCode: string): string;
export function format(self: number, currency: IvyCurrency | null): string;
export function format(self: number, arg: number | string | IvyCurrency | null): string {
  if (typeof arg === 'number') {
    // fun Double.format(digits: Int) = "%.${digits}f".format(this)
    return jFormat(`%.${arg}f`, self);
  }
  if (typeof arg === 'string') {
    // fun Double.format(currencyCode: String): String
    return format(self, IvyCurrency.fromCode(arg));
  }
  // fun Double.format(currency: IvyCurrency?): String
  const currency = arg;
  if (currency?.isCrypto === true) {
    const result = formatCrypto(self);
    const lastChar = result.length > 0 ? result.charAt(result.length - 1) : null;
    const separator = localDecimalSeparator();
    const separatorFirstChar = separator.length > 0 ? separator.charAt(0) : null;
    if (lastChar === separatorFirstChar) {
      const newResult = result.slice(0, -1);
      return newResult.length === 0 ? '0' : newResult;
    } else if (result.length === 0) {
      return '0';
    } else {
      return result;
    }
  } else {
    return formatFIAT(self);
  }
}

export function formatCrypto(self: number): string {
  const pattern = `###,###,##0.${'0'.repeat(9)}`;
  const format = new DecimalFormat(pattern);
  const numberStringWithZeros = format.format(self);

  let lastTrailingZeroIndex: number | null = null;
  for (let i = numberStringWithZeros.length - 1; i >= 0; i--) {
    if (numberStringWithZeros.charAt(i) === '0') {
      lastTrailingZeroIndex = i;
    } else {
      break;
    }
  }

  if (lastTrailingZeroIndex != null) {
    return numberStringWithZeros.substring(0, lastTrailingZeroIndex);
  } else {
    return numberStringWithZeros;
  }
}

function formatFIAT(self: number): string {
  return new DecimalFormat('#,##0.00').format(self);
}

export function shortenAmount(amount: number): string {
  if (abs(amount) >= MILLION) {
    return formatShortenedNumber(amount / MILLION, 'm');
  } else if (abs(amount) >= THOUSAND) {
    return formatShortenedNumber(amount / THOUSAND, 'k');
  } else {
    return doubleToString(amount);
  }
}

function formatShortenedNumber(number: number, extension: string): string {
  if (hasSignificantDecimalPart(number)) {
    return `${format(number, 2)}${extension}`;
  } else {
    return `${toInt(number)}${extension}`;
  }
}

export function hasSignificantDecimalPart(number: number): boolean {
  // TODO: Review, might cause trouble when integrating crypto
  const intPart = toInt(number);
  return abs(number - intPart) >= 0.009;
}

export function shouldShortAmount(amount: number): boolean {
  return abs(amount) >= N_100K;
}

export function formatInt(number: number): string {
  return new DecimalFormat('#,###,###,###').format(number);
}

export function decimalPartFormatted(currency: string, value: number): string {
  if (IvyCurrency.fromCode(currency)?.isCrypto === true) {
    const decimalPartFormatted = getOrNull(formatCrypto(value).split(localDecimalSeparator()), 1) ?? 'null';
    if (isNotBlank(decimalPartFormatted)) {
      return `${localDecimalSeparator()}${decimalPartFormatted}`;
    } else {
      return '';
    }
  } else {
    return `${localDecimalSeparator()}${decimalPartFormattedFIAT(value)}`;
  }
}

function decimalPartFormattedFIAT(value: number): string {
  return (
    getOrNull(new DecimalFormat('.00').format(value).split(localDecimalSeparator()), 1) ??
    getOrNull(doubleToString(value).split(localDecimalSeparator()), 1) ??
    'null'
  );
}

/** Kotlin `Long.length()` */
export function length(self: number): number {
  switch (self) {
    case 0:
      return 1;
    default:
      return toInt(log10(abs(self))) + 1;
  }
}

export function formatInputAmount(
  currency: string,
  amount: string,
  newSymbol: string,
  decimalCountMax = 2,
): string | null {
  const newlyEnteredNumberString = amount + newSymbol;

  const decimalPartString = getOrNull(newlyEnteredNumberString.split(localDecimalSeparator()), 1);
  const decimalCount = decimalPartString?.length ?? 0;

  const amountDouble = amountToDoubleOrNull(newlyEnteredNumberString);

  const decimalCountOkay = IvyCurrency.fromCode(currency)?.isCrypto === true || decimalCount <= decimalCountMax;
  if (amountDouble != null && decimalCountOkay) {
    const intPart = toInt(truncate(amountDouble));
    const decimalPartFormatted = decimalPartString != null ? `${localDecimalSeparator()}${decimalPartString}` : '';

    return formatInt(intPart) + decimalPartFormatted;
  }

  return null;
}

/**
toInt on numbers in the range (-1.0, 0.0) (exclusive of boundaries) will produce a positive int 0
So, this function append negative sign in that case
 */
export function integerPartFormatted(value: number): string {
  const preciseValue = toBigDecimal(value);
  const formattedValue = new DecimalFormat('###,###').format(preciseValue.toInt());
  if (value > -1.0 && value < 0.0) {
    return `-${formattedValue}`;
  } else {
    return formattedValue;
  }
}
