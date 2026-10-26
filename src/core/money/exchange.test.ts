import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../test/db/inMemoryDb';
import * as exchangeRates from '@fern/features/exchange-rates/data/exchangeRates';
import { saveRates } from '@fern/features/exchange-rates/data/exchangeRates';
import { Money } from './decimal';
import { exchange, exchangeOrZero, missingCurrencies, type MissingRates, newRateCache } from './exchange';

const to2 = (m: Money | null): string | null => (m == null ? null : m.toNumber().toFixed(2));

describe('exchange edge cases', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await saveRates([
      { baseCurrency: 'USD', currency: 'JPY', rate: 150, manualOverride: false },
      { baseCurrency: 'USD', currency: 'EUR', rate: 0.92, manualOverride: false },
      { baseCurrency: 'USD', currency: 'GBP', rate: 0.79, manualOverride: true },
      { baseCurrency: 'USD', currency: 'BTC', rate: 0.0000094, manualOverride: false },
    ]);
  });
  afterAll(() => closeInMemoryDatabase());

  it('a rate cache reads each rate once for a whole computation (one query per amount made totals slow)', async () => {
    const findRate = vi.spyOn(exchangeRates, 'findRate');
    const rates = newRateCache();
    let total = Money.ZERO;
    for (const amount of [1, 2, 3, 4]) {
      total = total.plus(
        await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'EUR' }, Money.of(amount), undefined, rates),
      );
    }
    expect(to2(total)).toBe('10.87');
    expect(findRate).toHaveBeenCalledTimes(1);
    findRate.mockRestore();
  });

  it('to the base currency keeps the precision (Kotlin `/` kept the amount scale: 10.0 JPY → 0.1 USD)', async () => {
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'JPY' }, Money.of(10)))).toBe('0.07');
    // a 3 JPY expense was 0.0 USD
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'JPY' }, Money.of(3)))).toBe('0.02');
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'JPY' }, Money.of(12346)))).toBe('82.31');
    // 1 BTC = 106,382.98 USD
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'BTC' }, Money.of(1)))).toBe('106382.98');
  });

  it('a chain A → base → B divides precisely before multiplying', async () => {
    // 100 GBP → USD (126.582278…) → EUR: 116.4557, not 126.6 × 0.92 = 116.47
    const eur = await exchange({ baseCurrency: 'USD', fromCurrency: 'GBP', toCurrency: 'EUR' }, Money.of(100));
    expect(to2(eur)).toBe('116.46');
    const jpy = await exchange({ baseCurrency: 'USD', fromCurrency: 'EUR', toCurrency: 'JPY' }, Money.of(1));
    expect(to2(jpy)).toBe('163.04');
  });

  it('from the base currency multiplies; same currency is the amount', async () => {
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'USD', toCurrency: 'JPY' }, Money.of(10)))).toBe(
      '1500.00',
    );
    expect(to2(await exchange({ baseCurrency: 'USD', fromCurrency: 'EUR', toCurrency: 'EUR' }, Money.of(7)))).toBe(
      '7.00',
    );
  });

  it('missing or blank currencies / rates: no conversion (null, or 0 for orZero)', async () => {
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: 'CHF' }, Money.of(10))).toBeNull();
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: null }, Money.of(10))).toBeNull();
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: ' ' }, Money.of(10))).toBeNull();
    expect((await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'CHF' }, Money.of(10))).toNumber()).toBe(0);
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: 'CHF' }, Money.ZERO)).toBe(Money.ZERO);
  });

  it('missing rate: left out of a total (0, never 1:1) and the currency is reported', async () => {
    const missing: MissingRates = new Set();
    const chf = await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'CHF' }, Money.of(10), missing);
    expect(chf.toNumber()).toBe(0);
    // base → a currency without a rate, and a chain where only the target lacks a rate
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'USD', toCurrency: 'SEK' }, Money.of(1), missing);
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'EUR', toCurrency: 'AUD' }, Money.of(1), missing);
    // converted amounts and zero amounts leave nothing out; a blank code has no rate to add
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'JPY' }, Money.of(10), missing);
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'NOK' }, Money.of(0), missing);
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: 'NOK' }, Money.parse('0.00'), missing);
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: ' ' }, Money.of(5), missing);
    await exchangeOrZero({ baseCurrency: 'USD', fromCurrency: null }, Money.of(5), missing);
    expect(missingCurrencies(missing)).toEqual(['AUD', 'CHF', 'SEK']);
  });

  it('a zero or negative stored rate is no rate', async () => {
    await openInMemoryDatabase();
    await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0, manualOverride: true }]);
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: 'EUR' }, Money.of(10))).toBeNull();
    expect(await exchange({ baseCurrency: 'USD', fromCurrency: 'USD', toCurrency: 'EUR' }, Money.of(10))).toBeNull();
  });
});
