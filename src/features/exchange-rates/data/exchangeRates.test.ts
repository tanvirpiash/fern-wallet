/**
 * Characterization of the `exchange_rates` table module as the replacement of the old `ExchangeRatesRepository` /
 * `ExchangeRateMapper` (domain pass D2a): rows with a blank code or a non-positive rate are skipped, codes are
 * trimmed + upper case, writes upsert by (base currency, currency).
 *
 * Equivalence evidence: in commit 801f754 ("D2a (1/2)") this file compared every read / write with the old repository
 * (real app runtime) — all equal; the snapshots were recorded from the unchanged module right after.
 */
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, INVALID_ROWS, seed } from '../../../../test/repositoryDataSets';
import { queryAll } from '@ivy/core/db/database';
import { runLegacy } from '@ivy/core/legacy';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { deleteAllRates, deleteRate, findAllRates, findManualOverrides, saveRate, saveRates } from './exchangeRates';

const rows = () => queryAll('SELECT * FROM exchange_rates ORDER BY baseCurrency, currency');

describe('exchange rates (ExchangeRatesRepository / ExchangeRateMapper)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('reads (golden): findAll / findAllManuallyOverridden', async () => {
      expect({ findAll: await findAllRates(), manual: await findManualOverrides() }).toMatchSnapshot();
    });

    it('writes: saveMany / save upsert, delete by (base, currency)', async () => {
      const copies = (await findAllRates()).map((it) => ({ ...it, currency: `${it.currency}X` }));
      const before = await rows();
      await saveRates(copies);
      expect((await rows()).length).toBe(before.length + copies.length);
      for (const it of copies) await deleteRate(it.baseCurrency, it.currency);
      expect(await rows()).toEqual(before);
      for (const it of copies) {
        await saveRate(it);
        await saveRate({ ...it, rate: it.rate * 2 });
        expect((await findAllRates()).filter((r) => r.currency === it.currency)).toEqual([
          { ...it, rate: it.rate * 2 },
        ]);
        await deleteRate(it.baseCurrency, it.currency);
      }
    });
  });

  it('deleteAll (and the LogoutLogic adapter)', async () => {
    await seed(INVALID_ROWS);
    // not in the app layer (only LogoutLogic depends on it): built from its own layer
    await runLegacy(
      Effect.provide(
        ExchangeRatesRepository.Tag.use((it) => it.deleteAll()),
        ExchangeRatesRepository.layer,
      ),
    );
    expect(await rows()).toEqual([]);
    await seed(INVALID_ROWS);
    await deleteAllRates();
    expect(await rows()).toEqual([]);
  });

  it('characterization: invalid rows are skipped, codes normalized', async () => {
    await seed(INVALID_ROWS);
    expect(await findAllRates()).toMatchInlineSnapshot(`
      [
        {
          "baseCurrency": "BGN",
          "currency": "USD",
          "manualOverride": false,
          "rate": 0.55,
        },
        {
          "baseCurrency": "BGN",
          "currency": "GBP",
          "manualOverride": true,
          "rate": 0.4,
        },
      ]
    `);
  });
});
