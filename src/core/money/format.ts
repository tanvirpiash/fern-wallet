/**
 * Amounts as text, exactly as the Kotlin app printed them (`AmountFormatting.kt` over `java.text.DecimalFormat` and
 * `String.format`): the app locale's grouping / decimal separators, HALF_EVEN rounding in `DecimalFormat`, HALF_UP in
 * `"%.2f".format(x)`.
 *
 *   formatAmount(1234.5, 'EUR')     // "1,234.50"  (fiat: the currency's decimals, #,##0.00)
 *   formatAmount(1234.5, 'JPY')     // "1,234"     (JPY has no decimals; KWD 3: "1,234.500")
 *   formatAmount(0.00012, 'BTC')    // "0.00012"   (crypto: up to 9 decimals, trailing zeros dropped)
 *   formatDigits(12.345, 2)         // "12.35"     ("%.2f")
 *   shortenAmount(1_250_000)        // "1.25m"
 */
import { Decimal } from 'decimal.js';
import { doubleToString } from '@fern/core/doubleToString';
import { Locale } from '@fern/core/i18n/locale';
import { currencyCode as normalizedCode, currencyInfo, decimalPlaces } from './currency';

// ---------------------------------------------------------------- java.text.DecimalFormat

/** The grouping / decimal separators of a locale (`DecimalFormatSymbols`), from `Intl`. */
interface NumberSymbols {
  readonly grouping: string;
  readonly decimal: string;
}

/** per language tag: every amount on screen is formatted with them, and building an `Intl.NumberFormat` is slow */
const symbolsCache = new Map<string, NumberSymbols>();

function numberSymbols(locale: Locale = Locale.getDefault()): NumberSymbols {
  const tag = locale.toLanguageTag();
  const cached = symbolsCache.get(tag);
  if (cached !== undefined) return cached;
  let grouping = ',';
  let decimal = '.';
  try {
    const parts = new Intl.NumberFormat(tag, { useGrouping: true }).formatToParts(1234567.891);
    grouping = parts.find((p) => p.type === 'group')?.value ?? ',';
    decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.';
  } catch {
    // keep the defaults
  }
  const symbols = { grouping, decimal };
  symbolsCache.set(tag, symbols);
  return symbols;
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
  const [intPattern = '', fracPattern = ''] = pattern.split('.');
  const lastComma = intPattern.lastIndexOf(',');
  const groupingSize = lastComma >= 0 ? intPattern.length - lastComma - 1 : 0;
  const minInt = (intPattern.match(/0/g) ?? []).length;
  const minFrac = fractionDigits ?? (fracPattern.match(/0/g) ?? []).length;
  const maxFrac = fractionDigits ?? fracPattern.length;

  let d = value instanceof Decimal ? value : new Decimal(value);
  const negative = d.isNegative();
  d = d.abs().toDecimalPlaces(maxFrac, rounding);
  let [intStr = '', fracStr = ''] = d.toFixed(maxFrac).split('.');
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

/**
 * An amount text never shows a negative zero: `-0` and negatives that round to zero ("-0.00", "-0") lose the minus.
 * Departs from Java's `DecimalFormat` / `String.format`, which print "-0.00" (e.g. for an empty expense total).
 */
function noNegativeZero(text: string): string {
  return text.startsWith('-') && !/[1-9]/.test(text) ? text.slice(1) : text;
}

/** Kotlin `Double.format(digits)` = `"%.<digits>f".format(this)` (app locale), without a negative zero. */
export function formatDigits(value: number, digits: number): string {
  return noNegativeZero(formatFixed(value, digits));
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
 * empty), everything else with the currency's own decimals, HALF_EVEN (`#,##0.00`; JPY `#,##0`, KWD `#,##0.000`;
 * blank or unknown codes 2). Kotlin printed every fiat currency with 2 (user decision 2026-10-25). Stored values keep
 * their decimals: 1,234.5 JPY shows as "1,234".
 */
export function formatAmount(value: number, currencyCode: string): string {
  return noNegativeZero(formatAmountText(value, currencyCode));
}

function formatAmountText(value: number, currencyCode: string): string {
  // the code normalized (trim + upper-case: " btc " is BTC); a blank code formats like fiat
  if (currencyInfo(normalizedCode(currencyCode) ?? '')?.isCrypto === true) {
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
  const decimals = decimalPlaces(currencyCode);
  return formatDecimal(value, decimals > 0 ? `#,##0.${'0'.repeat(decimals)}` : '#,##0');
}

/** Whether `formatAmount(value, currencyCode)` shows zero ("0.00", "0"): e.g. a cashflow of 0.004 or -5.5e-17. */
export function displaysAsZero(value: number, currencyCode: string): boolean {
  return !/[1-9]/.test(formatAmount(value, currencyCode));
}

/** `value` rounded like `formatDigits(value, 2)` ("%.2f": HALF_UP). */
const roundedTo2 = (value: number): Decimal => new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

function formatShortenedNumber(value: number, extension: string): string {
  // Kotlin `hasSignificantDecimalPart`; a value that rounds to a whole number prints as one (1.999 → "2", not "2.00";
  // Kotlin printed "2.00m"), and no `Int` overflow (Kotlin's `toInt()` capped 2.5e15 at 2147483647)
  if (Math.abs(value - Math.trunc(value)) < 0.009) return `${Math.trunc(value)}${extension}`;
  const rounded = roundedTo2(value);
  return rounded.isInteger() ? `${rounded.toFixed(0)}${extension}` : `${formatDigits(value, 2)}${extension}`;
}

/**
 * Kotlin `shortenAmount`: "1.25m", "12k", else the plain `Double.toString()`. A thousands value that rounds up to
 * 1000k is shown in millions (999,999 → "1m"; Kotlin printed "1000.00k").
 */
export function shortenAmount(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= MILLION || (abs >= THOUSAND && roundedTo2(abs / THOUSAND).greaterThanOrEqualTo(THOUSAND))) {
    return formatShortenedNumber(amount / MILLION, 'm');
  }
  if (abs >= THOUSAND) return formatShortenedNumber(amount / THOUSAND, 'k');
  return doubleToString(amount);
}

/** Kotlin `shouldShortAmount`: from 100k on. */
export function shouldShortAmount(amount: number): boolean {
  return Math.abs(amount) >= N_100K;
}
