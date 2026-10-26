/**
 * Currency exchange (Kotlin `ExchangeAct` + the pure `exchange` / `validExchangeRate`): converts an amount with the
 * stored rates `baseCurrency → currency` (`exchange_rates`). Codes are normalized like everywhere else (trimmed,
 * upper-case: an account stored as " gbp " uses the GBP rates — Kotlin used them as given and found none); a blank
 * code fails. The rates are read per lookup; a computation over many amounts passes a `RateCache` (`newRateCache()`)
 * so each rate is read once.
 *
 *   from == to         → the amount
 *   from == base       → amount × rate(base → to)
 *   to == base         → amount / rate(base → from)          (34 significant digits, HALF_EVEN; Kotlin's `/` kept the
 *                                                             amount's scale: 10.0 JPY → 0.1 USD — departs from Kotlin)
 *   otherwise          → amount / rate(base → from) × rate(base → to)
 *
 * null = no conversion possible (blank code, missing or non-positive rate) — Kotlin's `None`. A zero amount of scale 0
 * (`BigDecimal.ZERO`) is returned as is before anything else is checked.
 *
 * Missing rate (user decision 2026-10-25): an amount that can't be converted is LEFT OUT of a total (`exchangeOrZero`
 * adds 0), never counted 1:1. Totals collect the currencies they left out in a `MissingRates` set, so the screens can
 * warn ("No exchange rate for JPY — totals leave it out") and link to Exchange rates.
 */
import { findRate } from '@fern/features/exchange-rates/data/exchangeRates';
import { currencyCode } from './currency';
import { Money } from './decimal';

export interface ExchangeData {
  readonly baseCurrency: string;
  /** null = unknown (no conversion) */
  readonly fromCurrency: string | null;
  /** defaults to the base currency */
  readonly toCurrency?: string;
}

/** The normalized code (trimmed, upper-case), or null when blank. */
const validCurrency = (code: string | null): string | null => (code != null ? currencyCode(code) : null);

/** Whether `exchange` would return an amount as it is: both codes valid and the same once normalized. */
export function sameCurrency(a: string | null, b: string | null): boolean {
  const from = validCurrency(a);
  return from != null && from === validCurrency(b);
}

/** The rates one computation read (`base/currency` → rate): a total over many amounts reads each rate once. */
export type RateCache = Map<string, Promise<Money | null>>;

export function newRateCache(): RateCache {
  return new Map();
}

/** Kotlin `validExchangeRate`: the stored rate if it is > 0, as `Double.toBigDecimal()`. */
function validRate(baseCurrency: string, currency: string, rates?: RateCache): Promise<Money | null> {
  const key = `${baseCurrency}/${currency}`;
  let rate = rates?.get(key);
  if (rate === undefined) {
    rate = findRate(baseCurrency, currency).then((it) => (it != null && it > 0 ? Money.of(it) : null));
    rates?.set(key, rate);
  }
  return rate;
}

export async function exchange(data: ExchangeData, amount: Money, rates?: RateCache): Promise<Money | null> {
  if (amount.equals(Money.ZERO)) return Money.ZERO;

  const fromCurrency = validCurrency(data.fromCurrency);
  if (fromCurrency == null) return null;
  const toCurrency = validCurrency(data.toCurrency ?? data.baseCurrency);
  if (toCurrency == null) return null;

  if (fromCurrency === toCurrency) return amount;

  const baseCurrency = validCurrency(data.baseCurrency);
  if (baseCurrency == null) return null;
  if (baseCurrency === fromCurrency) {
    const rateFromTo = await validRate(fromCurrency, toCurrency, rates);
    return rateFromTo != null ? amount.times(rateFromTo) : null;
  }
  if (baseCurrency === toCurrency) {
    // e.g. 10 EUR → BGN with rate (BGN → EUR) ≈ 0.51: 10 / 0.51 ≈ 19.67 BGN
    const rateToFrom = await validRate(toCurrency, fromCurrency, rates);
    return rateToFrom != null ? amount.divPrecise(rateToFrom) : null;
  }
  const rateBaseFrom = await validRate(baseCurrency, fromCurrency, rates);
  if (rateBaseFrom == null) return null;
  const rateBaseTo = await validRate(baseCurrency, toCurrency, rates);
  if (rateBaseTo == null) return null;
  return amount.divPrecise(rateBaseFrom).times(rateBaseTo);
}

/** The currencies a total left out because there was no exchange rate for them (filled by the totals). */
export type MissingRates = Set<string>;

/** The currencies of a `MissingRates` set, sorted (what a screen shows). */
export function missingCurrencies(missing: ReadonlySet<string>): string[] {
  return [...missing].sort();
}

/**
 * Which currency of a failed conversion has no rate (null when there's nothing a rate could fix: a blank / unknown
 * code, e.g. a transaction of a deleted account).
 */
async function currencyWithoutRate(data: ExchangeData, rates?: RateCache): Promise<string | null> {
  const fromCurrency = validCurrency(data.fromCurrency);
  const toCurrency = validCurrency(data.toCurrency ?? data.baseCurrency);
  const baseCurrency = validCurrency(data.baseCurrency);
  if (fromCurrency == null || toCurrency == null || baseCurrency == null) return null;
  if (fromCurrency !== baseCurrency && (await validRate(baseCurrency, fromCurrency, rates)) == null)
    return fromCurrency;
  if (toCurrency !== baseCurrency && (await validRate(baseCurrency, toCurrency, rates)) == null) return toCurrency;
  return null;
}

/** Notes a currency without a rate (normalized; a blank code is no currency a rate could fix). */
export function noteMissingRate(missing: MissingRates | undefined, code: string): void {
  const normalized = currencyCode(code);
  if (missing != null && normalized != null) missing.add(normalized);
}

/** Records the currency a failed conversion of `amount` left out (a zero amount leaves nothing out). */
export async function recordMissingRate(
  missing: MissingRates | undefined,
  data: ExchangeData,
  amount: Money | number,
  rates?: RateCache,
): Promise<void> {
  if (missing == null) return;
  const zero = typeof amount === 'number' ? amount === 0 : amount.compareTo(Money.ZERO) === 0;
  if (zero) return;
  const currency = await currencyWithoutRate(data, rates);
  if (currency != null) noteMissingRate(missing, currency);
}

/**
 * `exchange(…).orZero()` / `getOrNull() ?: BigDecimal.ZERO`: an amount that can't be converted is left out of the
 * total (0); its currency goes into `missing`.
 */
export async function exchangeOrZero(
  data: ExchangeData,
  amount: Money,
  missing?: MissingRates,
  rates?: RateCache,
): Promise<Money> {
  const result = await exchange(data, amount, rates);
  if (result != null) return result;
  await recordMissingRate(missing, data, amount, rates);
  return Money.ZERO;
}
