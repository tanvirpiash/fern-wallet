import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { binding, hiltModule, provides, type Injectable } from '@ivy/di/Hilt';
import { ContentNegotiation, HttpClient, HttpTimeout } from '@ivy/io/ktor/client';

/**
 * `@Qualifier @Retention(AnnotationRetention.BINARY) annotation class DriveHttpClient`
 *
 * NOTE(port): a qualifier becomes its own injectable key for the qualified `HttpClient`.
 */
export const DriveHttpClient: Injectable<HttpClient> = binding<HttpClient>(
  '@com.ivy.drivebackup.di.DriveHttpClient io.ktor.client.HttpClient',
  () => DriveBackupModule.provideDriveHttpClient,
);

const TIMEOUT_MS = 60_000;

/** @Module @InstallIn(SingletonComponent::class) */
export const DriveBackupModule = hiltModule({
  /**
   * A dedicated client without the Logging plugin, so access tokens and
   * the user's financial data never end up in Logcat.
   *
   * @Provides @Singleton @DriveHttpClient
   */
  provideDriveHttpClient: () =>
    provides(
      DriveHttpClient,
      () => [Json] as const,
      (json) => {
        return new HttpClient((config) => {
          config.install(ContentNegotiation, (it) => {
            it.json(json);
          });
          config.install(HttpTimeout, (it) => {
            it.requestTimeoutMillis = TIMEOUT_MS;
            it.socketTimeoutMillis = TIMEOUT_MS;
          });
        });
      },
    ),
});
