/**
 * Screens that convert amounts reload for the rates they can use (`RATES_IN_USE_TABLE`: base currency → a currency an
 * account uses), not for the daily sync's hundreds of others; the Exchange rates screen (`EXCHANGE_RATES_TABLE`)
 * reloads for every rate.
 */
import { QueryObserver } from '@tanstack/react-query';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { account } from '../../../../test/featureFixtures';
import { transaction } from '@fern/core/db/database';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import { deleteAllRates, deleteRate, EXCHANGE_RATES_TABLE, RATES_IN_USE_TABLE, saveRates } from './exchangeRates';

/** How often a query reading `table` ran (a mounted screen). */
function counter(table: string) {
  let runs = 0;
  const observer = new QueryObserver(queryClient, {
    queryKey: [table],
    meta: { tables: [table] },
    queryFn: async () => ++runs,
  });
  const unsubscribe = observer.subscribe(() => undefined);
  return { runs: () => runs, unsubscribe };
}

const rate = (baseCurrency: string, currency: string, value = 2) => ({
  baseCurrency,
  currency,
  rate: value,
  manualOverride: false,
});

/** Lets the refetches a write started run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('rates in use', () => {
  let inUse: ReturnType<typeof counter>;
  let all: ReturnType<typeof counter>;

  beforeAll(async () => {
    await openInMemoryDatabase();
    connectQueryInvalidation();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 'settings',
    });
    await accounts.saveMany([account('usd', 'USD', 0), account('eur', 'EUR', 1), account('gbp', ' gbp ', 2)]);
    inUse = counter(RATES_IN_USE_TABLE);
    all = counter(EXCHANGE_RATES_TABLE);
    await settle();
  });
  afterAll(() => {
    inUse.unsubscribe();
    all.unsubscribe();
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it('a rate no account uses, or from another base, reloads only the Exchange rates screen', async () => {
    const before = [inUse.runs(), all.runs()];
    await saveRates([rate('USD', 'JPY'), rate('USD', 'BTC'), rate('EUR', 'USD')]);
    await settle();
    expect([inUse.runs(), all.runs()]).toEqual([before[0], (before[1] ?? 0) + 1]);
  });

  it('a rate an account uses reloads the converting screens too (codes as stored or normalized)', async () => {
    for (const write of [
      () => saveRates([rate('USD', 'JPY'), rate('USD', 'EUR')]),
      () => saveRates([rate('USD', 'GBP')]),
      () => deleteRate('USD', 'EUR'),
      () => deleteAllRates(),
    ]) {
      const before = inUse.runs();
      await write();
      await settle();
      expect(inUse.runs()).toBe(before + 1);
    }
  });

  it('in a transaction, once it ended', async () => {
    const before = inUse.runs();
    await transaction(async (tx) => {
      await saveRates([rate('USD', 'EUR', 3)], tx);
      await settle();
      expect(inUse.runs()).toBe(before);
    });
    await settle();
    expect(inUse.runs()).toBe(before + 1);
  });
});
