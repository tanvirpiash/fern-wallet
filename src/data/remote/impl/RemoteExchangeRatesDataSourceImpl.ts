import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { messageOf } from '@ivy/kotlin/Kotlin';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { HttpClient } from '../../di/KtorClientModule';
import type { RemoteExchangeRatesDataSource } from '../RemoteExchangeRatesDataSource';
import { ExchangeRatesResponse } from '../responses/ExchangeRatesResponse';

export class RemoteExchangeRatesDataSourceImpl implements RemoteExchangeRatesDataSource {
  static readonly Tag = Context.Service<RemoteExchangeRatesDataSourceImpl>(
    'com.ivy.data.remote.impl.RemoteExchangeRatesDataSourceImpl',
  );
  static readonly layer: Layer.Layer<RemoteExchangeRatesDataSourceImpl> = injectable(
    RemoteExchangeRatesDataSourceImpl.Tag,
    () => [HttpClient] as const,
    (ktorClient) => new RemoteExchangeRatesDataSourceImpl(ktorClient),
  );

  // NOTE(port): `dagger.Lazy<HttpClient>` — layers are already built lazily, so the client is injected directly.
  constructor(private readonly ktorClient: HttpClient) {}

  private readonly urls: readonly string[] = [
    'https://currency-api.pages.dev/v1/currencies/eur.json',
    'https://currency-api.pages.dev/v1/currencies/eur.min.json',
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.min.json',
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/eur.json',
  ];

  fetchEurExchangeRates(): Effect.Effect<Result.Result<ExchangeRatesResponse, string>>;
  fetchEurExchangeRates(url: string): Effect.Effect<Result.Result<ExchangeRatesResponse, string>>;
  fetchEurExchangeRates(url?: string): Effect.Effect<Result.Result<ExchangeRatesResponse, string>> {
    if (url !== undefined) {
      // private suspend fun fetchEurExchangeRates(url: String) = catch({ … }) { e -> Either.Left(…) }
      return tryCatch(
        this.ktorClient.get(url).pipe(
          Effect.flatMap((response) => response.body(ExchangeRatesResponse)),
          Effect.map((it): Result.Result<ExchangeRatesResponse, string> => Result.succeed(it)),
        ),
        (e) => Result.fail(messageOf(e) ?? 'Error fetching exchange rates'),
      );
    }
    return Effect.gen({ self: this }, function* () {
      let latestResult: Result.Result<ExchangeRatesResponse, string> = Result.fail('Impossible');
      for (const url of this.urls) {
        latestResult = yield* this.fetchEurExchangeRates(url);
        if (Result.isSuccess(latestResult)) {
          return latestResult;
        }
      }
      return latestResult;
    });
  }
}
