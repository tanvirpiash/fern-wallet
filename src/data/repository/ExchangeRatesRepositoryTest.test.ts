import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import type { ExchangeRatesDao } from '@ivy/data/db/dao/read/ExchangeRatesDao';
import type { WriteExchangeRatesDao } from '@ivy/data/db/dao/write/WriteExchangeRatesDao';
import type { ExchangeRate } from '@ivy/data/model/ExchangeRate';
import type { RemoteExchangeRatesDataSource } from '@ivy/data/remote/RemoteExchangeRatesDataSource';
import { ExchangeRatesResponse } from '@ivy/data/remote/responses/ExchangeRatesResponse';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import type { ExchangeRateMapper } from '@ivy/data/repository/mapper/ExchangeRateMapper';

describe('ExchangeRatesRepositoryTest', () => {
  // mockk<ExchangeRateMapper>() / mockk<ExchangeRatesDao>() / mockk<WriteExchangeRatesDao>()
  // mockk<RemoteExchangeRatesDataSource>()
  let mapper: { toDomain: Mock; toEntity: Mock };
  let exchangeRatesDao: object;
  let writeExchangeRatesDao: object;
  let remoteExchangeRatesDataSource: { fetchEurExchangeRates: Mock };

  let repository: ExchangeRatesRepository;

  beforeEach(() => {
    mapper = { toDomain: vi.fn(), toEntity: vi.fn() };
    exchangeRatesDao = {};
    writeExchangeRatesDao = {};
    remoteExchangeRatesDataSource = { fetchEurExchangeRates: vi.fn() };

    repository = new ExchangeRatesRepository(
      /* mapper = */ mapper as unknown as ExchangeRateMapper,
      /* exchangeRatesDao = */ exchangeRatesDao as ExchangeRatesDao,
      /* writeExchangeRatesDao = */ writeExchangeRatesDao as WriteExchangeRatesDao,
      /* remoteExchangeRatesDataSource = */ remoteExchangeRatesDataSource as unknown as RemoteExchangeRatesDataSource,
      /* dispatchers = */ TestDispatchersProvider,
    );
  });

  it('fetchExchangeRates - successful network responses', async () => {
    // given
    const mockResponse = ExchangeRatesResponse.create({
      date: '',
      rates: {},
    });
    const mockRates = [] as ExchangeRate[]; // mockk<List<ExchangeRate>>()
    mapper.toDomain.mockImplementation((it: unknown) => {
      expect(it).toBe(mockResponse);
      return Result.succeed(mockRates);
    });
    remoteExchangeRatesDataSource.fetchEurExchangeRates.mockReturnValue(Effect.succeed(Result.succeed(mockResponse)));

    // when
    const result = await Effect.runPromise(repository.fetchEurExchangeRates());

    // then
    expect(Result.isSuccess(result)).toBe(true);
    expect(Result.getOrNull(result)).toBe(mockRates);
  });

  it('fetchExchangeRates - unsuccessful network responses', async () => {
    // given
    const errResponse = 'Network Error';
    remoteExchangeRatesDataSource.fetchEurExchangeRates.mockReturnValue(Effect.succeed(Result.fail(errResponse)));

    // when
    const result = await Effect.runPromise(repository.fetchEurExchangeRates());

    // then
    expect(Result.isFailure(result)).toBe(true);
    expect(Result.isFailure(result) ? result.failure : null).toBe(errResponse);
  });
});
