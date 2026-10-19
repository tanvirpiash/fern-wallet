import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { mapNotNull } from '@ivy/kotlin/collections';
import { ExchangeRatesDao } from '../db/dao/read/ExchangeRatesDao';
import { WriteExchangeRatesDao } from '../db/dao/write/WriteExchangeRatesDao';
import type { ExchangeRate } from '../model/ExchangeRate';
import type { AssetCode } from '../model/primitive/AssetCode';
import { RemoteExchangeRatesDataSource } from '../remote/RemoteExchangeRatesDataSource';
import { ExchangeRateMapper } from './mapper/ExchangeRateMapper';

export class ExchangeRatesRepository {
  static readonly Tag = Context.Service<ExchangeRatesRepository>('com.ivy.data.repository.ExchangeRatesRepository');
  static readonly layer: Layer.Layer<ExchangeRatesRepository> = injectable(
    ExchangeRatesRepository.Tag,
    () =>
      [
        ExchangeRateMapper,
        ExchangeRatesDao,
        WriteExchangeRatesDao,
        RemoteExchangeRatesDataSource,
        DispatchersProvider,
      ] as const,
    (mapper, exchangeRatesDao, writeExchangeRatesDao, remoteExchangeRatesDataSource, dispatchers) =>
      new ExchangeRatesRepository(
        mapper,
        exchangeRatesDao,
        writeExchangeRatesDao,
        remoteExchangeRatesDataSource,
        dispatchers,
      ),
  );

  constructor(
    private readonly mapper: ExchangeRateMapper,
    private readonly exchangeRatesDao: ExchangeRatesDao,
    private readonly writeExchangeRatesDao: WriteExchangeRatesDao,
    private readonly remoteExchangeRatesDataSource: RemoteExchangeRatesDataSource,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  fetchEurExchangeRates(): Effect.Effect<Result.Result<ExchangeRate[], string>> {
    return Effect.result(
      Effect.gen({ self: this }, function* () {
        const response = yield* Effect.fromResult(yield* this.remoteExchangeRatesDataSource.fetchEurExchangeRates());
        return yield* Effect.fromResult(this.mapper.toDomain(response));
      }),
    );
  }

  findAll(): Stream.Stream<ExchangeRate[]> {
    return Stream.map(this.exchangeRatesDao.findAll(), (entities) =>
      mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
    );
  }

  findAllManuallyOverridden(): Effect.Effect<ExchangeRate[]> {
    return Effect.map(this.exchangeRatesDao.findAllManuallyOverridden(), (entities) =>
      mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
    );
  }

  save(value: ExchangeRate): Effect.Effect<void> {
    return Effect.suspend(() => this.writeExchangeRatesDao.save(this.mapper.toEntity(value)));
  }

  saveManyRates(values: readonly ExchangeRate[]): Effect.Effect<void> {
    return Effect.suspend(() => this.writeExchangeRatesDao.saveMany(values.map((it) => this.mapper.toEntity(it))));
  }

  deleteAll(): Effect.Effect<void> {
    return this.writeExchangeRatesDao.deleteAll();
  }

  deleteByBaseCurrencyAndCurrency(baseCurrency: AssetCode, currency: AssetCode): Effect.Effect<void> {
    return this.writeExchangeRatesDao.deleteByBaseCurrencyAndCurrency(
      /* baseCurrency = */ baseCurrency.code,
      /* currency = */ currency.code,
    );
  }
}
