import * as Context from 'effect/Context';
import * as Data from 'effect/Data';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import { hiltModule, provides } from '@ivy/di/Hilt';
import { Timber } from '@ivy/android/util/Log';
import type { KSerializer } from '@ivy/kotlinx/serialization';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';

/** Ktor client failure (network error, timeout, or body that can't be deserialized). */
export class HttpClientException extends Data.TaggedError('HttpClientException')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/** Ktor `HttpResponse` (subset). */
export class HttpResponse {
  constructor(
    readonly status: number,
    readonly bodyText: string,
    private readonly json: Json,
  ) {}

  /** `response.body<T>()` through `ContentNegotiation { json(json) }` */
  body<T>(serializer: KSerializer<T>): Effect.Effect<T, HttpClientException> {
    return Effect.try({
      try: () => this.json.decodeFromString(serializer, this.bodyText),
      catch: (e) => new HttpClientException({ message: e instanceof Error ? e.message : String(e), cause: e }),
    });
  }
}

/**
 * NOTE(port): `io.ktor.client.HttpClient` replaced by `fetch`, configured like `KtorClientModule.provideKtorClient`:
 * ContentNegotiation(json) + Logging(LogLevel.BODY -> Timber.d).
 */
export class HttpClient {
  static readonly Tag = Context.Service<HttpClient>('io.ktor.client.HttpClient');
  static readonly layer: Layer.Layer<HttpClient> = Layer.suspend(() => KtorClientModule.provideKtorClient);

  constructor(
    private readonly json: Json,
    private readonly logger: (message: string) => void,
  ) {}

  /** `client.get(url)` */
  get(url: string): Effect.Effect<HttpResponse, HttpClientException> {
    return Effect.tryPromise({
      try: async (signal) => {
        this.logger(`REQUEST: ${url}\nMETHOD: GET`);
        const res = await fetch(url, { method: 'GET', signal, headers: { Accept: 'application/json' } });
        const text = await res.text();
        this.logger(
          `RESPONSE: ${res.status} ${res.statusText}\nMETHOD: GET\nFROM: ${url}\nBODY START\n${text}\nBODY END`,
        );
        return new HttpResponse(res.status, text, this.json);
      },
      catch: (e) => new HttpClientException({ message: e instanceof Error ? e.message : String(e), cause: e }),
    });
  }
}

/** @Module @InstallIn(SingletonComponent::class) */
export const KtorClientModule = hiltModule({
  /** @Provides @Singleton */
  provideKtorClient: () =>
    provides(
      HttpClient,
      () => [Json] as const,
      (json) => {
        return new HttpClient(json, (message: string) => {
          Timber.d(message);
        });
      },
    ),
});
