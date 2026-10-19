/**
 * Ktor client (`io.ktor.client.*`, `io.ktor.http.*`) on top of `fetch` — the parts the app uses:
 *
 *   HttpClient {                                     new HttpClient((config) => {
 *     install(ContentNegotiation) { json(json) }       config.install(ContentNegotiation, (it) => it.json(json));
 *     install(HttpTimeout) {                            config.install(HttpTimeout, (it) => {
 *       requestTimeoutMillis = 60_000                     it.requestTimeoutMillis = 60_000;
 *     }                                                 });
 *   }                                                })
 *
 *   client.get(url) {                                yield* client.get(url, (req) => {
 *     bearerAuth(token)                                req.bearerAuth(token);
 *     parameter("fields", "id,name")                   req.parameter('fields', 'id,name');
 *   }.body<Dto>()                                    }).pipe(Effect.flatMap((it) => it.body(Dto)))
 *
 * Requests are suspend calls → `Effect`. Failures (network errors, timeouts, bodies that can't be deserialized) are
 * defects, like Kotlin's unchecked exceptions (catch them with `tryCatch` from `@ivy/kotlin/coroutines`).
 * The whole response body is read when the request completes, so the `body…()` readers never touch the network.
 */
import * as Effect from 'effect/Effect';
import type { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { bytesToString, Charsets, toByteArray } from '@ivy/data/file/FileSystem';
import type { KSerializer } from '@ivy/kotlinx/serialization';

// ---------------------------------------------------------------- io.ktor.http

/** `io.ktor.http.ContentType` (only its string form is used) */
export class ContentType {
  private constructor(private readonly value: string) {}

  /** `ContentType.parse(value)` */
  static parse(value: string): ContentType {
    return new ContentType(value);
  }

  toString(): string {
    return this.value;
  }
}

/** `io.ktor.http.HttpStatusCode` */
export class HttpStatusCode {
  constructor(
    readonly value: number,
    readonly description: string,
  ) {}

  /** `HttpStatusCode.isSuccess()` */
  isSuccess(): boolean {
    return this.value >= 200 && this.value < 300;
  }

  toString(): string {
    return `${this.value} ${this.description}`;
  }
}

/** `io.ktor.http.Parameters` */
export class Parameters {
  constructor(readonly entries: readonly (readonly [string, string])[]) {}

  /** `formUrlEncode()` */
  formUrlEncode(): string {
    return this.entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  }
}

/** `io.ktor.http.ParametersBuilder` */
export class ParametersBuilder {
  private readonly entries: [string, string][] = [];

  append(name: string, value: string): void {
    this.entries.push([name, value]);
  }

  build(): Parameters {
    return new Parameters([...this.entries]);
  }
}

/** `parameters { append(name, value) }` */
export function parameters(builder: (it: ParametersBuilder) => void): Parameters {
  const b = new ParametersBuilder();
  builder(b);
  return b.build();
}

/** `io.ktor.http.content.ByteArrayContent` */
export class ByteArrayContent {
  constructor(
    readonly bytes: Uint8Array,
    readonly contentType: ContentType | null = null,
  ) {}
}

// ---------------------------------------------------------------- io.ktor.client.request

/** `io.ktor.client.request.HttpRequestBuilder` (+ its extensions `parameter`, `bearerAuth`, `header`, `setBody`) */
export class HttpRequestBuilder {
  /** `url.parameters` */
  readonly parameters = new ParametersBuilder();
  readonly headers: Record<string, string> = {};
  body: Uint8Array | string | null = null;

  constructor(
    public method: string,
    public url: string,
  ) {}

  /** `parameter(key, value)`: appends a URL query parameter; a `null` value is skipped (like Ktor). */
  parameter(key: string, value: unknown): void {
    if (value != null) this.parameters.append(key, String(value));
  }

  /** `header(key, value)` */
  header(key: string, value: unknown): void {
    if (value != null) this.headers[key] = String(value);
  }

  /** `bearerAuth(token)` */
  bearerAuth(token: string): void {
    this.header('Authorization', `Bearer ${token}`);
  }

  /** `contentType(type)` */
  contentType(type: ContentType): void {
    this.header('Content-Type', type.toString());
  }

  /** `setBody(body)`; a `ByteArrayContent` also sets its content type. */
  setBody(body: ByteArrayContent | Uint8Array | string): void {
    if (body instanceof ByteArrayContent) {
      this.body = body.bytes;
      if (body.contentType != null) this.contentType(body.contentType);
    } else {
      this.body = body;
    }
  }

  /** NOTE(port): the URL with the query parameters, like `url.buildString()`. */
  buildUrl(): string {
    const query = this.parameters
      .build()
      .entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    if (query.length === 0) return this.url;
    return `${this.url}${this.url.includes('?') ? '&' : '?'}${query}`;
  }
}

// ---------------------------------------------------------------- io.ktor.client.statement

/** `io.ktor.client.statement.HttpResponse` */
export class HttpResponse {
  constructor(
    readonly status: HttpStatusCode,
    private readonly bytes: Uint8Array,
    private readonly json: Json | null,
  ) {}

  /** `bodyAsText()` */
  bodyAsText(): Effect.Effect<string> {
    return Effect.sync(() => bytesToString(this.bytes, Charsets.UTF_8));
  }

  /** `bodyAsBytes()` / `body<ByteArray>()` */
  bodyAsBytes(): Effect.Effect<Uint8Array> {
    return Effect.succeed(this.bytes);
  }

  /** `body<T>()` through `ContentNegotiation { json(json) }` */
  body<T>(serializer: KSerializer<T>): Effect.Effect<T> {
    return Effect.sync(() => {
      if (this.json == null) {
        throw new Error(`NoTransformationFoundException: no ContentNegotiation installed to read the body as JSON`);
      }
      return this.json.decodeFromString(serializer, bytesToString(this.bytes, Charsets.UTF_8));
    });
  }
}

// ---------------------------------------------------------------- io.ktor.client.plugins

/** A client plugin: `install(Plugin) { … }` configures a fresh `C`. */
export interface HttpClientPlugin<C> {
  readonly key: string;
  createConfig(): C;
}

/** `io.ktor.client.plugins.contentnegotiation.ContentNegotiation` (JSON only). */
export class ContentNegotiationConfig {
  converter: Json | null = null;

  /** `json(json)` */
  json(json: Json): void {
    this.converter = json;
  }
}

export const ContentNegotiation: HttpClientPlugin<ContentNegotiationConfig> = {
  key: 'ContentNegotiation',
  createConfig: () => new ContentNegotiationConfig(),
};

/** `io.ktor.client.plugins.logging.LogLevel` */
export enum LogLevel {
  ALL = 'ALL',
  HEADERS = 'HEADERS',
  BODY = 'BODY',
  INFO = 'INFO',
  NONE = 'NONE',
}

/** `io.ktor.client.plugins.logging.Logger` */
export interface Logger {
  log(message: string): void;
}

/**
 * `io.ktor.client.plugins.logging.Logging`.
 * NOTE(port): any level but `NONE` logs the request line and the full response (status, url, body), like `BODY`.
 */
export class LoggingConfig {
  level: LogLevel = LogLevel.HEADERS;
  logger: Logger = { log: (message) => console.log(message) };
}

export const Logging: HttpClientPlugin<LoggingConfig> = {
  key: 'Logging',
  createConfig: () => new LoggingConfig(),
};

/**
 * `io.ktor.client.plugins.HttpTimeout`.
 * NOTE(port): `fetch` has no socket/connect timeouts; only `requestTimeoutMillis` is enforced (it covers both).
 */
export class HttpTimeoutConfig {
  requestTimeoutMillis: number | null = null;
  connectTimeoutMillis: number | null = null;
  socketTimeoutMillis: number | null = null;
}

export const HttpTimeout: HttpClientPlugin<HttpTimeoutConfig> = {
  key: 'HttpTimeout',
  createConfig: () => new HttpTimeoutConfig(),
};

/** `io.ktor.client.plugins.HttpRequestTimeoutException` */
export class HttpRequestTimeoutException extends Error {
  constructor(url: string, timeoutMillis: number) {
    super(`Request timeout has expired [url=${url}, request_timeout=${timeoutMillis} ms]`);
    this.name = 'HttpRequestTimeoutException';
  }
}

// ---------------------------------------------------------------- io.ktor.client.HttpClient

/** `io.ktor.client.HttpClientConfig` */
export class HttpClientConfig {
  /** @internal */
  readonly plugins = new Map<string, unknown>();

  /** `install(plugin) { configure }`; installing a plugin again re-configures the same config (like Ktor). */
  install<C>(plugin: HttpClientPlugin<C>, configure: (it: C) => void = () => {}): void {
    let config = this.plugins.get(plugin.key) as C | undefined;
    if (config === undefined) {
      config = plugin.createConfig();
      this.plugins.set(plugin.key, config);
    }
    configure(config);
  }

  /** @internal */
  pluginOrNull<C>(plugin: HttpClientPlugin<C>): C | null {
    return (this.plugins.get(plugin.key) as C | undefined) ?? null;
  }
}

/** `io.ktor.client.HttpClient` */
export class HttpClient {
  private readonly json: Json | null;
  private readonly logger: Logger | null;
  private readonly requestTimeoutMillis: number | null;

  /** `HttpClient { block }` */
  constructor(block: (config: HttpClientConfig) => void = () => {}) {
    const config = new HttpClientConfig();
    block(config);
    this.json = config.pluginOrNull(ContentNegotiation)?.converter ?? null;
    const logging = config.pluginOrNull(Logging);
    this.logger = logging != null && logging.level !== LogLevel.NONE ? logging.logger : null;
    this.requestTimeoutMillis = config.pluginOrNull(HttpTimeout)?.requestTimeoutMillis ?? null;
  }

  /** `client.get(url) { block }` */
  get(url: string, block: (req: HttpRequestBuilder) => void = () => {}): Effect.Effect<HttpResponse> {
    return this.request('GET', url, block);
  }

  /** `client.post(url) { block }` */
  post(url: string, block: (req: HttpRequestBuilder) => void = () => {}): Effect.Effect<HttpResponse> {
    return this.request('POST', url, block);
  }

  /** `client.delete(url) { block }` */
  delete(url: string, block: (req: HttpRequestBuilder) => void = () => {}): Effect.Effect<HttpResponse> {
    return this.request('DELETE', url, block);
  }

  /** `client.submitForm(url, formParameters)`: POST, `application/x-www-form-urlencoded`. */
  submitForm(
    url: string,
    formParameters: Parameters,
    block: (req: HttpRequestBuilder) => void = () => {},
  ): Effect.Effect<HttpResponse> {
    return this.request('POST', url, (req) => {
      req.setBody(
        new ByteArrayContent(
          toByteArray(formParameters.formUrlEncode(), Charsets.UTF_8),
          ContentType.parse('application/x-www-form-urlencoded'),
        ),
      );
      block(req);
    });
  }

  private request(method: string, url: string, block: (req: HttpRequestBuilder) => void): Effect.Effect<HttpResponse> {
    return Effect.promise(async (signal) => {
      const req = new HttpRequestBuilder(method, url);
      // ContentNegotiation registers `Accept: application/json` for every request
      if (this.json != null) req.header('Accept', 'application/json');
      block(req);
      const fullUrl = req.buildUrl();
      const body = typeof req.body === 'string' ? toByteArray(req.body, Charsets.UTF_8) : req.body;

      const controller = new AbortController();
      const onAbort = () => controller.abort();
      signal.addEventListener('abort', onAbort);
      let timedOut = false;
      const timeoutMillis = this.requestTimeoutMillis;
      const timer =
        timeoutMillis != null
          ? setTimeout(() => {
              timedOut = true;
              controller.abort();
            }, timeoutMillis)
          : null;
      try {
        this.logger?.log(`REQUEST: ${fullUrl}\nMETHOD: ${req.method}`);
        const res = await fetch(fullUrl, {
          method: req.method,
          headers: req.headers,
          body: (body ?? undefined) as BodyInit | undefined,
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (this.logger != null) {
          this.logger.log(
            `RESPONSE: ${res.status} ${res.statusText}\nMETHOD: ${req.method}\nFROM: ${fullUrl}\n` +
              `BODY START\n${bytesToString(bytes, Charsets.UTF_8)}\nBODY END`,
          );
        }
        return new HttpResponse(new HttpStatusCode(res.status, res.statusText), bytes, this.json);
      } catch (e) {
        if (timedOut && timeoutMillis != null) throw new HttpRequestTimeoutException(fullUrl, timeoutMillis);
        throw e;
      } finally {
        if (timer != null) clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
      }
    });
  }
}
