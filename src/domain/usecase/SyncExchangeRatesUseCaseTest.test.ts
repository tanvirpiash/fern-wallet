import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import * as Option from 'effect/Option';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ContentNegotiation, HttpClient } from '@ivy/io/ktor/client';
import { RemoteExchangeRatesDataSourceImpl } from '@ivy/data/remote/impl/RemoteExchangeRatesDataSourceImpl';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import { ExchangeRateMapper } from '@ivy/data/repository/mapper/ExchangeRateMapper';
import { SyncExchangeRatesUseCase } from './exchange/SyncExchangeRatesUseCase';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../test/room/InMemoryRoom';

/**
 * NOTE(port): the Kotlin instrumented test calls the real currency API over the network. Unit tests must not depend
 * on the network, so `fetch` (what the ported Ktor client uses) answers with a recorded-shape response of the
 * currency API (`{ "date": …, "eur": { "<code>": rate } }`); everything from the HTTP client down to Room is real.
 */
const FAKE_EUR_RATES_RESPONSE = JSON.stringify({
  date: '2024-01-25',
  eur: {
    bgn: 1.955902,
    btc: 0.0000251,
    eur: 1,
    gbp: 0.854671,
    jpy: 160.512345,
    usd: 1.087412,
  },
});

describe('SyncExchangeRatesUseCaseTest', () => {
  let useCase: SyncExchangeRatesUseCase;
  let repository: ExchangeRatesRepository;
  let db: IvyRoomDatabase;

  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(FAKE_EUR_RATES_RESPONSE, { status: 200, headers: { 'Content-Type': 'application/json' } }),
      ),
    );
    // `Room.inMemoryDatabaseBuilder(context, IvyRoomDatabase::class.java).build()`
    db = await inMemoryIvyRoomDatabase();

    repository = new ExchangeRatesRepository(
      /* mapper = */ new ExchangeRateMapper(),
      /* exchangeRatesDao = */ db.exchangeRatesDao,
      /* writeExchangeRatesDao = */ db.writeExchangeRatesDao,
      /* remoteExchangeRatesDataSource = */ new RemoteExchangeRatesDataSourceImpl(
        // ktorClient = { KtorClientModule.provideKtorClient(KotlinxSerializationModule.provideJson()) }
        // NOTE(port): without the Logging plugin (keeps the test output quiet).
        /* ktorClient = */ new HttpClient((config) => {
          config.install(ContentNegotiation, (it) => {
            it.json(new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true));
          });
        }),
      ),
      /* dispatchers = */ TestDispatchersProvider,
    );

    useCase = new SyncExchangeRatesUseCase(repository);
  });

  afterEach(async () => {
    closeInMemoryDatabase();
    vi.unstubAllGlobals();
  });

  it('syncsExchangeRates', async () => {
    // given
    const exchangeRatesDao = db.exchangeRatesDao;

    // when
    const res = await Effect.runPromise(useCase.sync(AssetCode.USD));

    // then
    expect(Result.isSuccess(res)).toBe(true);
    const savedRates = Option.getOrThrow(await Effect.runPromise(Stream.runHead(exchangeRatesDao.findAll())));
    expect(savedRates.length).toBeGreaterThan(0);
    console.log(`Saved ${savedRates.length} exchange rates`);
    const eurRate = savedRates.find((it) => it.currency === 'EUR')?.rate ?? null;
    expect(eurRate).not.toBeNull();
    expect(eurRate).toBeGreaterThan(0.0);
  });
});
