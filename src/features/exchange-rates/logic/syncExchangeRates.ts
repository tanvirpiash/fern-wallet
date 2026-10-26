/**
 * Refreshes the automatic exchange rates for `baseCurrency` (Kotlin `SyncExchangeRatesUseCase`): fetches EUR rates,
 * converts them to the base currency and saves every rate the user hasn't overridden. Only rates that changed are
 * written: an unchanged download writes nothing, so no screen reloads its totals for it.
 */
import { currencyCode, isPositiveNumber } from '@fern/core/money/currency';
import { findAllRates, saveRates, type ExchangeRate } from '../data/exchangeRates';
import { fetchEurRates } from '../data/remoteRates';

export async function syncExchangeRates(baseCurrency: string): Promise<void> {
  // "eur": { "bgn": 1.955902, "usd": 1.062366 } → EUR-based rates by upper-case code
  const eurRates = new Map<string, number>();
  for (const [code, rate] of Object.entries(await fetchEurRates())) {
    const currency = currencyCode(code);
    if (currency != null && isPositiveNumber(rate)) eurRates.set(currency, rate);
  }
  if (eurRates.size === 0) throw new Error('Failed to map exchange rates to domain');

  const eurToBase = eurRates.get(baseCurrency);
  if (eurToBase == null) throw new Error(`EUR to ${baseCurrency} rate not found.`);

  const stored = new Map(
    (await findAllRates()).filter((it) => it.baseCurrency === baseCurrency).map((it) => [it.currency, it]),
  );
  const rates: ExchangeRate[] = [];
  for (const [currency, eurRate] of eurRates) {
    const rate = eurRate / eurToBase;
    const current = stored.get(currency);
    if (!isPositiveNumber(rate) || current?.manualOverride === true || current?.rate === rate) continue;
    rates.push({ baseCurrency, currency, rate, manualOverride: false });
  }
  if (rates.length > 0) await saveRates(rates);
}
