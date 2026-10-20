/**
 * Equivalence (domain pass D2a) of the `exchange_rates` table module with the old `ExchangeRatesRepository` /
 * `ExchangeRateMapper` (real app runtime, realistic data sets): the same rows are skipped (blank code, non-positive
 * rate), codes are normalized the same way and the writes store the same rows. Plus a characterization.
 */
import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, INVALID_ROWS, seed } from '../../../../test/repositoryDataSets';
import { queryAll } from '@ivy/core/db/database';
import { runLegacy } from '@ivy/core/legacy';
import { ExchangeRate as DomainRate } from '@ivy/data/model/ExchangeRate';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import {
  deleteAllRates,
  deleteRate,
  findAllRates,
  findManualOverrides,
  saveRate,
  saveRates,
  type ExchangeRate,
} from './exchangeRates';

const old = <A>(f: (repository: ExchangeRatesRepository) => Effect.Effect<A>): Promise<A> =>
  // not in the app layer (only LogoutLogic depends on it): built from its own layer
  runLegacy(Effect.provide(ExchangeRatesRepository.Tag.use(f), ExchangeRatesRepository.layer));

const toDomain = (it: ExchangeRate): DomainRate =>
  DomainRate({
    baseCurrency: AssetCode.unsafe(it.baseCurrency),
    currency: AssetCode.unsafe(it.currency),
    rate: PositiveDouble.unsafe(it.rate),
    manualOverride: it.manualOverride,
  });

const rows = () => queryAll('SELECT * FROM exchange_rates ORDER BY baseCurrency, currency');

describe('exchange rates ≡ ExchangeRatesRepository / ExchangeRateMapper', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  describe.each(DATA_SETS)('$name', (set) => {
    beforeAll(() => seed(set));

    it('findAll / findAllManuallyOverridden', async () => {
      const first = await old((r) =>
        Effect.map(Stream.runHead(r.findAll()), (it) => (it._tag === 'Some' ? it.value : [])),
      );
      expect((await findAllRates()).map(toDomain)).toEqual(first);
      expect((await findManualOverrides()).map(toDomain)).toEqual(await old((r) => r.findAllManuallyOverridden()));
    });

    it('save / saveMany / delete write the same rows', async () => {
      const valid = await findAllRates();
      const copies = valid.map((it) => ({ ...it, currency: `${it.currency}X` }));
      await old((r) => r.saveManyRates(copies.map(toDomain)));
      const oldRows = await rows();
      for (const it of copies) {
        await old((r) =>
          r.deleteByBaseCurrencyAndCurrency(AssetCode.unsafe(it.baseCurrency), AssetCode.unsafe(it.currency)),
        );
      }
      await saveRates(copies);
      expect(await rows()).toEqual(oldRows);
      for (const it of copies) await deleteRate(it.baseCurrency, it.currency);
      for (const it of copies) {
        await old((r) => r.save(toDomain(it)));
        const oldRow = await rows();
        await deleteRate(it.baseCurrency, it.currency);
        await saveRate(it);
        expect(await rows()).toEqual(oldRow);
        await deleteRate(it.baseCurrency, it.currency);
      }
    });
  });

  it('deleteAll', async () => {
    await seed(INVALID_ROWS);
    await old((r) => r.deleteAll());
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
