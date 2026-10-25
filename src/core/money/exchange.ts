/**
 * Currency exchange (Kotlin `ExchangeAct` + the pure `exchange` / `validExchangeRate`): converts an amount with the
 * stored rates `baseCurrency → currency` (`exchange_rates`). The codes are used as given (a blank code fails, nothing
 * is normalized) and the rates are read per lookup, exactly like the Kotlin DAO lookup.
 *
 *   from == to         → the amount
 *   from == base       → amount × rate(base → to)
 *   to == base         → amount / rate(base → from)          (34 significant digits, HALF_EVEN; Kotlin's `/` kept the
 *                                                             amount's scale: 10.0 JPY → 0.1 USD — departs from Kotlin)
 *   otherwise          → amount / rate(base → from) × rate(base → to)
 *
 * null = no conversion possible (blank code, missing or non-positive rate) — Kotlin's `None`. A zero amount of scale 0
 * (`BigDecimal.ZERO`) is returned as is before anything else is checked.
 */
import { findRate } from '@ivy/features/exchange-rates/data/exchangeRates';
import { Money } from './decimal';

export interface ExchangeData {
  readonly baseCurrency: string;
  /** null = unknown (no conversion) */
  readonly fromCurrency: string | null;
  /** defaults to the base currency */
  readonly toCurrency?: string;
}

/** Kotlin `isNotNullOrBlank` (`String.isBlank`: only whitespace). */
const validCurrency = (code: string | null): string | null => (code != null && code.trim() !== '' ? code : null);

/** Kotlin `validExchangeRate`: the stored rate if it is > 0, as `Double.toBigDecimal()`. */
async function validRate(baseCurrency: string, currency: string): Promise<Money | null> {
  const rate = await findRate(baseCurrency, currency);
  return rate != null && rate > 0 ? Money.of(rate) : null;
}

export async function exchange(data: ExchangeData, amount: Money): Promise<Money | null> {
  if (amount.equals(Money.ZERO)) return Money.ZERO;

  const fromCurrency = validCurrency(data.fromCurrency);
  if (fromCurrency == null) return null;
  const toCurrency = validCurrency(data.toCurrency ?? data.baseCurrency);
  if (toCurrency == null) return null;

  if (fromCurrency === toCurrency) return amount;

  const baseCurrency = validCurrency(data.baseCurrency);
  if (baseCurrency == null) return null;
  if (baseCurrency === fromCurrency) {
    const rateFromTo = await validRate(fromCurrency, toCurrency);
    return rateFromTo != null ? amount.times(rateFromTo) : null;
  }
  if (baseCurrency === toCurrency) {
    // e.g. 10 EUR → BGN with rate (BGN → EUR) ≈ 0.51: 10 / 0.51 ≈ 19.67 BGN
    const rateToFrom = await validRate(toCurrency, fromCurrency);
    return rateToFrom != null ? amount.divPrecise(rateToFrom) : null;
  }
  const rateBaseFrom = await validRate(baseCurrency, fromCurrency);
  if (rateBaseFrom == null) return null;
  const rateBaseTo = await validRate(baseCurrency, toCurrency);
  if (rateBaseTo == null) return null;
  return amount.divPrecise(rateBaseFrom).times(rateBaseTo);
}

/** `exchange(…).orZero()` / `getOrNull() ?: BigDecimal.ZERO` */
export async function exchangeOrZero(data: ExchangeData, amount: Money): Promise<Money> {
  return (await exchange(data, amount)) ?? Money.ZERO;
}
