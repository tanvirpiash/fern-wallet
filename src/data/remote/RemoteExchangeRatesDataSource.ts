import type * as Effect from 'effect/Effect';
import type * as Result from 'effect/Result';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { ExchangeRatesResponse } from './responses/ExchangeRatesResponse';
import { RemoteDataSourceModule } from '../di/RemoteDataSourceModule';

export interface RemoteExchangeRatesDataSource {
  fetchEurExchangeRates(): Effect.Effect<Result.Result<ExchangeRatesResponse, string>>;
}

export const RemoteExchangeRatesDataSource: Injectable<RemoteExchangeRatesDataSource> =
  binding<RemoteExchangeRatesDataSource>(
    'com.ivy.data.remote.RemoteExchangeRatesDataSource',
    () => RemoteDataSourceModule.bindExchangeRatesDataSource,
  );
