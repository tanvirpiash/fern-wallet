import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onTablesChanged } from '@fern/core/db/database';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { findAllRates, saveRate } from '../data/exchangeRates';
import { syncExchangeRates } from './syncExchangeRates';

// The rates API is on the network: `fetch` answers with a recorded-shape response.
const EUR_RATES = JSON.stringify({ date: '2024-09-25', eur: { bgn: 1.95583, eur: 1, usd: 1.087412, xyz: 0 } });

describe('syncExchangeRates', () => {
  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(EUR_RATES, { status: 200, headers: { 'Content-Type': 'application/json' } })),
    );
    await openInMemoryDatabase();
  });

  afterEach(() => {
    closeInMemoryDatabase();
    vi.unstubAllGlobals();
  });

  it('saves the EUR rates converted to the base currency, skipping invalid ones', async () => {
    await syncExchangeRates('USD');
    const rates = await findAllRates();
    expect(rates.map((r) => r.currency).sort()).toEqual(['BGN', 'EUR', 'USD']);
    expect(rates.every((r) => r.baseCurrency === 'USD' && !r.manualOverride)).toBe(true);
    expect(rates.find((r) => r.currency === 'EUR')?.rate).toBeCloseTo(1 / 1.087412, 10);
    expect(rates.find((r) => r.currency === 'USD')?.rate).toBe(1);
  });

  it('an unchanged download writes nothing (no screen reloads its totals); a changed rate is written', async () => {
    await syncExchangeRates('USD');
    const changed: string[][] = [];
    const off = onTablesChanged((tables) => changed.push([...tables]));
    await syncExchangeRates('USD');
    expect(changed).toEqual([]);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(EUR_RATES.replace('1.087412', '1.1'), { status: 200 })),
    );
    await syncExchangeRates('USD');
    expect(changed).toEqual([['exchange_rates']]);
    expect((await findAllRates()).find((r) => r.currency === 'EUR')?.rate).toBeCloseTo(1 / 1.1, 10);
    off();
  });

  it('keeps manual overrides', async () => {
    await saveRate({ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: true });
    await syncExchangeRates('USD');
    const eur = (await findAllRates()).find((r) => r.currency === 'EUR');
    expect(eur).toEqual({ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: true });
  });

  it('fails when the base currency has no EUR rate', async () => {
    await expect(syncExchangeRates('ABC')).rejects.toThrow('EUR to ABC rate not found.');
  });

  it('falls back to the next mirror', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(new Response(EUR_RATES, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await syncExchangeRates('EUR');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
