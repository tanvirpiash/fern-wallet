import { binding, hiltModule, provides, type Injectable } from '@ivy/di/Hilt';
import { Timber } from '@ivy/android/util/Log';
import { ContentNegotiation, HttpClient as KtorHttpClient, Logging, LogLevel, type Logger } from '@ivy/io/ktor/client';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';

/**
 * NOTE(port): DI key of the unqualified `io.ktor.client.HttpClient` (Dagger keys it by type). The client itself is
 * the runtime's `HttpClient` from `@ivy/io/ktor/client`.
 */
export type HttpClient = KtorHttpClient;
export const HttpClient: Injectable<HttpClient> = binding<HttpClient>(
  'io.ktor.client.HttpClient',
  () => KtorClientModule.provideKtorClient,
);

/** @Module @InstallIn(SingletonComponent::class) */
export const KtorClientModule = hiltModule({
  /** @Provides @Singleton */
  provideKtorClient: () =>
    provides(
      HttpClient,
      () => [Json] as const,
      (json) => {
        return new KtorHttpClient((config) => {
          config.install(ContentNegotiation, (it) => {
            it.json(json);
          });

          config.install(Logging, (it) => {
            it.level = LogLevel.BODY;
            it.logger = {
              log(message: string): void {
                Timber.d(message);
              },
            } satisfies Logger;
          });
        });
      },
    ),
});
