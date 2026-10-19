import * as Effect from 'effect/Effect';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { bytesToString, Charsets, toByteArray } from '@ivy/data/file/FileSystem';
import { binding, hiltModule, provides, type Injectable } from '@ivy/di/Hilt';
import type { KSerializer } from '@ivy/kotlinx/serialization';

// ---------------------------------------------------------------- io.ktor.client (subset)
/*
 * NOTE(port): Ktor's `HttpClient` → a small `fetch` wrapper with the features this module installs:
 * `ContentNegotiation { json(json) }` (`response.body(serializer)`) and `HttpTimeout`
 * (request/socket timeout → an `AbortController` timer). Deliberately no logging (see `provideDriveHttpClient`).
 * Failures (network errors, timeouts) are defects, like Kotlin's unchecked exceptions.
 */

/** Ktor `HttpRequestBuilder` (the parts the Drive API uses). */
export interface HttpRequestBuilder {
  /** `bearerAuth(token)` */
  bearerAuth?: string;
  /** `parameter(key, value)` */
  parameters?: Readonly<Record<string, string | number>>;
  /** `setBody(ByteArrayContent(bytes, contentType))` */
  body?: Uint8Array | string;
  contentType?: string;
}

/** Ktor `HttpResponse` */
export class HttpResponse {
  constructor(
    /** `status.value` */
    readonly status: number,
    private readonly bytes: Uint8Array,
    private readonly json: Json,
  ) {}

  /** `status.isSuccess()` */
  isSuccess(): boolean {
    return this.status >= 200 && this.status < 300;
  }

  /** `bodyAsText()` */
  bodyAsText(): string {
    return bytesToString(this.bytes, Charsets.UTF_8);
  }

  /** `body<ByteArray>()` */
  bodyAsBytes(): Uint8Array {
    return this.bytes;
  }

  /** `body<T>()` through `ContentNegotiation { json(json) }` */
  body<T>(serializer: KSerializer<T>): T {
    return this.json.decodeFromString(serializer, this.bodyAsText());
  }
}

export class HttpRequestTimeoutException extends Error {
  constructor(url: string, timeoutMillis: number) {
    super(`Request timeout has expired [url=${url}, request_timeout=${timeoutMillis} ms]`);
    this.name = 'HttpRequestTimeoutException';
  }
}

export class HttpClient {
  constructor(
    private readonly json: Json,
    /** `HttpTimeout { requestTimeoutMillis; socketTimeoutMillis }` */
    private readonly requestTimeoutMillis: number,
  ) {}

  get(url: string, block: HttpRequestBuilder = {}): Effect.Effect<HttpResponse> {
    return this.request('GET', url, block);
  }

  post(url: string, block: HttpRequestBuilder = {}): Effect.Effect<HttpResponse> {
    return this.request('POST', url, block);
  }

  delete(url: string, block: HttpRequestBuilder = {}): Effect.Effect<HttpResponse> {
    return this.request('DELETE', url, block);
  }

  /** `submitForm(url, formParameters = parameters { … })` (POST, `application/x-www-form-urlencoded`) */
  submitForm(url: string, formParameters: Readonly<Record<string, string>>): Effect.Effect<HttpResponse> {
    const form = Object.entries(formParameters)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    return this.request('POST', url, { body: form, contentType: 'application/x-www-form-urlencoded' });
  }

  private request(method: string, url: string, block: HttpRequestBuilder): Effect.Effect<HttpResponse> {
    return Effect.promise(async (signal) => {
      const query = Object.entries(block.parameters ?? {})
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&');
      const fullUrl = query ? `${url}?${query}` : url;
      const headers: Record<string, string> = {};
      if (block.bearerAuth != null) headers.Authorization = `Bearer ${block.bearerAuth}`;
      if (block.contentType != null) headers['Content-Type'] = block.contentType;

      const controller = new AbortController();
      const onAbort = () => controller.abort();
      signal.addEventListener('abort', onAbort);
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.requestTimeoutMillis);
      try {
        const body = typeof block.body === 'string' ? toByteArray(block.body, Charsets.UTF_8) : block.body;
        const res = await fetch(fullUrl, {
          method,
          headers,
          body: body as BodyInit | undefined,
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await res.arrayBuffer());
        return new HttpResponse(res.status, bytes, this.json);
      } catch (e) {
        if (timedOut) throw new HttpRequestTimeoutException(fullUrl, this.requestTimeoutMillis);
        throw e;
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
      }
    });
  }
}

// ---------------------------------------------------------------- module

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
        return new HttpClient(
          json, // install(ContentNegotiation) { json(json) }
          TIMEOUT_MS, // install(HttpTimeout) { requestTimeoutMillis = TIMEOUT_MS; socketTimeoutMillis = TIMEOUT_MS }
        );
      },
    ),
});
