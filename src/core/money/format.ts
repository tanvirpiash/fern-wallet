/**
 * Amounts as text, exactly as the Kotlin app printed them (`AmountFormatting.kt` over `java.text.DecimalFormat` and
 * `String.format`): the app locale's grouping / decimal separators, HALF_EVEN rounding in `DecimalFormat`, HALF_UP in
 * `"%.2f".format(x)`.
 *
 *   formatAmount(1234.5, 'EUR')     // "1,234.50"  (fiat: #,##0.00)
 *   formatAmount(0.00012, 'BTC')    // "0.00012"   (crypto: up to 9 decimals, trailing zeros dropped)
 *   formatDigits(12.345, 2)         // "12.35"     ("%.2f")
 *   shortenAmount(1_250_000)        // "1.25m"
 */
import { Decimal } from 'decimal.js';
import { doubleToString } from '@ivy/core/doubleToString';
import { Locale } from '@ivy/core/i18n/locale';
import { currencyInfo } from './currency';

// ---------------------------------------------------------------- java.text.DecimalFormat

/** The grouping / decimal separators of a locale (`DecimalFormatSymbols`), from `Intl`. */
interface NumberSymbols {
  readonly grouping: string;
  readonly decimal: string;
}

function numberSymbols(locale: Locale = Locale.getDefault()): NumberSymbols {
  let grouping = ',';
  let decimal = '.';
  try {
    const parts = new Intl.NumberFormat(locale.toLanguageTag(), { useGrouping: true }).formatToParts(1234567.891);
    grouping = parts.find((p) => p.type === 'group')?.value ?? ',';
    decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
  } catch {
    // keep the defaults
  }
  return { grouping, decimal };
}

/** The app locale's decimal separator (Kotlin `localDecimalSeparator()`). */
export function decimalSeparator(): string {
  return numberSymbols().decimal;
}

/** The app locale's grouping separator (Kotlin `localGroupingSeparator()`). */
export function groupingSeparator(): string {
  return numberSymbols().grouping;
}

type Rounding = typeof Decimal.ROUND_HALF_EVEN | typeof Decimal.ROUND_HALF_UP;

/**
 * `new DecimalFormat(pattern).format(value)` for the patterns the app uses (`#,##0.00`, `###,###,##0.000000000`,
 * `0.00`…): grouping size from the last `,`, minimum integer digits = the `0`s before the point, fraction digits
 * between the `0`s and all digits after it. Negative values (and -0) get a leading minus, also when they round to 0.
 */
function decimalFormat(
  pattern: string,
  value: number | Decimal,
  symbols: NumberSymbols,
  rounding: Rounding = Decimal.ROUND_HALF_EVEN,
  fractionDigits?: number,
): string {
  if (typeof value === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (!Number.isFinite(value)) return (value < 0 ? '-' : '') + '∞';
  }
  const [intPattern, fracPattern = ''] = pattern.split('.');
  const lastComma = intPattern.lastIndexOf(',');
  const groupingSize = lastComma >= 0 ? intPattern.length - lastComma - 1 : 0;
  const minInt = (intPattern.match(/0/g) ?? []).length;
  const minFrac = fractionDigits ?? (fracPattern.match(/0/g) ?? []).length;
  const maxFrac = fractionDigits ?? fracPattern.length;

  let d = value instanceof Decimal ? value : new Decimal(value);
  const negative = d.isNegative();
  d = d.abs().toDecimalPlaces(maxFrac, rounding);
  let [intStr, fracStr = ''] = d.toFixed(maxFrac).split('.');
  while (fracStr.length > minFrac && fracStr.endsWith('0')) fracStr = fracStr.slice(0, -1);
  intStr = intStr.replace(/^0+/, '');
  if (intStr.length < minInt) intStr = intStr.padStart(minInt, '0');
  if (groupingSize > 0 && intStr.length > groupingSize) {
    const parts: string[] = [];
    for (let i = intStr.length; i > 0; i -= groupingSize) {
      parts.unshift(intStr.slice(Math.max(0, i - groupingSize), i));
    }
    intStr = parts.join(symbols.grouping);
  }
  let out = intStr;
  if (fracStr.length > 0) out += symbols.decimal + fracStr;
  if (out.length === 0) out = '0';
  return (negative ? '-' : '') + out;
}

/** `new DecimalFormat(pattern).format(value)` in the app locale (HALF_EVEN). */
export function formatDecimal(value: number, pattern: string, locale: Locale = Locale.getDefault()): string {
  return decimalFormat(pattern, value, numberSymbols(locale));
}

/** `String.format(locale, "%.<digits>f", value)` (java.util.Formatter: HALF_UP, no grouping). */
export function formatFixed(value: number, digits: number, locale: Locale = Locale.getDefault()): string {
  return decimalFormat('0', new Decimal(value), numberSymbols(locale), Decimal.ROUND_HALF_UP, digits);
}

// ---------------------------------------------------------------- amounts (AmountFormatting.kt)

const MILLION = 1000000;
const N_100K = 100000;
const THOUSAND = 1000;

/** Kotlin `Double.toInt()`: truncates toward zero, saturates at the Int range, NaN → 0. */
function toInt(x: number): number {
  if (Number.isNaN(x)) return 0;
  if (x >= 2147483647) return 2147483647;
  if (x <= -2147483648) return -2147483648;
  return Math.trunc(x);
}

/** Kotlin `Double.format(digits)` = `"%.<digits>f".format(this)` (app locale). */
export function formatDigits(value: number, digits: number): string {
  return formatFixed(value, digits);
}

/** Kotlin `formatCrypto()`: up to 9 decimals, trailing zeros cut. */
function formatCrypto(value: number): string {
  const withZeros = formatDecimal(value, `###,###,##0.${'0'.repeat(9)}`);
  let lastTrailingZeroIndex: number | null = null;
  for (let i = withZeros.length - 1; i >= 0; i--) {
    if (withZeros.charAt(i) === '0') lastTrailingZeroIndex = i;
    else break;
  }
  return lastTrailingZeroIndex != null ? withZeros.substring(0, lastTrailingZeroIndex) : withZeros;
}

/**
 * Kotlin `Double.format(currencyCode)`: crypto currencies with up to 9 decimals (no dangling separator, "0" when
 * empty), everything else (fiat, blank or unknown codes) as `#,##0.00`.
 */
export function formatAmount(value: number, currencyCode: string): string {
  if (currencyInfo(currencyCode)?.isCrypto === true) {
    const result = formatCrypto(value);
    const lastChar = result.length > 0 ? result.charAt(result.length - 1) : null;
    const separator = decimalSeparator();
    const separatorFirstChar = separator.length > 0 ? separator.charAt(0) : null;
    if (lastChar === separatorFirstChar) {
      const newResult = result.slice(0, -1);
      return newResult.length === 0 ? '0' : newResult;
    }
    return result.length === 0 ? '0' : result;
  }
  return formatDecimal(value, '#,##0.00');
}

function formatShortenedNumber(value: number, extension: string): string {
  // Kotlin `hasSignificantDecimalPart`
  const significantDecimals = Math.abs(value - toInt(value)) >= 0.009;
  return significantDecimals ? `${formatDigits(value, 2)}${extension}` : `${toInt(value)}${extension}`;
}

/** Kotlin `shortenAmount`: "1.25m", "12k", else the plain `Double.toString()`. */
export function shortenAmount(amount: number): string {
  if (Math.abs(amount) >= MILLION) return formatShortenedNumber(amount / MILLION, 'm');
  if (Math.abs(amount) >= THOUSAND) return formatShortenedNumber(amount / THOUSAND, 'k');
  return doubleToString(amount);
}

/** Kotlin `shouldShortAmount`: from 100k on. */
export function shouldShortAmount(amount: number): boolean {
  return Math.abs(amount) >= N_100K;
}
