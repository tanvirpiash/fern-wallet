import * as Cause from 'effect/Cause';
import * as Effect from 'effect/Effect';
import * as Exit from 'effect/Exit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import {
  ByteArrayContent,
  ContentNegotiation,
  ContentType,
  HttpClient,
  HttpRequestTimeoutException,
  HttpTimeout,
  Logging,
  LogLevel,
  parameters,
} from '@ivy/io/ktor/client';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { Field, ListSerializer, serializable } from '@ivy/kotlinx/serialization';

interface Dto {
  readonly id: string;
  readonly size: string | null;
}

const Dto = serializable<Dto>({
  id: Field.string(),
  size: Field.string().nullable().default(null),
});

const json = new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true);

function jsonClient(): HttpClient {
  return new HttpClient((config) => {
    config.install(ContentNegotiation, (it) => {
      it.json(json);
    });
  });
}

type FetchArgs = [string, RequestInit];

describe('io.ktor.client HttpClient', () => {
  let fetchMock: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response('{"id":"1","size":"42","extra":true}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function lastCall(): FetchArgs {
    return fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as FetchArgs;
  }

  it('get with parameter(), bearerAuth() and ContentNegotiation body', async () => {
    const response = await Effect.runPromise(
      jsonClient().get('https://example.com/files', (req) => {
        req.bearerAuth('token');
        req.parameter('fields', 'files(id,name)');
        req.parameter('orderBy', 'createdTime desc');
        req.parameter('pageSize', 100);
        req.parameter('skipped', null);
      }),
    );
    const [url, init] = lastCall();
    expect(url).toBe('https://example.com/files?fields=files(id%2Cname)&orderBy=createdTime%20desc&pageSize=100');
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer token' });
    expect(init.body).toBeUndefined();

    expect(response.status.value).toBe(200);
    expect(response.status.isSuccess()).toBe(true);
    expect(await Effect.runPromise(response.body(Dto))).toEqual({ id: '1', size: '42' });
    expect(await Effect.runPromise(response.bodyAsText())).toBe('{"id":"1","size":"42","extra":true}');
  });

  it('parameter() appends to a URL that already has a query', async () => {
    await Effect.runPromise(
      jsonClient().get('https://example.com/a?x=1', (req) => {
        req.parameter('y', 2);
      }),
    );
    expect(lastCall()[0]).toBe('https://example.com/a?x=1&y=2');
  });

  it('decodes a top-level JSON array with ListSerializer', async () => {
    fetchMock.mockResolvedValueOnce(new Response('[{"id":"a"},{"id":"b","size":1}]', { status: 200 }));
    const response = await Effect.runPromise(jsonClient().get('https://example.com/list'));
    expect(await Effect.runPromise(response.body(ListSerializer(Dto)))).toEqual([
      { id: 'a', size: null },
      { id: 'b', size: '1' },
    ]);
  });

  it('post with setBody(ByteArrayContent) and delete', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    await Effect.runPromise(
      jsonClient().post('https://example.com/upload', (req) => {
        req.parameter('uploadType', 'multipart');
        req.setBody(new ByteArrayContent(bytes, ContentType.parse('multipart/related; boundary=b')));
      }),
    );
    let [url, init] = lastCall();
    expect(url).toBe('https://example.com/upload?uploadType=multipart');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'multipart/related; boundary=b' });
    expect(init.body).toBe(bytes);

    await Effect.runPromise(jsonClient().delete('https://example.com/files/1'));
    [url, init] = lastCall();
    expect(url).toBe('https://example.com/files/1');
    expect(init.method).toBe('DELETE');
  });

  it('submitForm posts url-encoded form parameters', async () => {
    await Effect.runPromise(
      new HttpClient().submitForm(
        'https://example.com/revoke',
        parameters((it) => {
          it.append('token', 'a b&c');
        }),
      ),
    );
    const [url, init] = lastCall();
    expect(url).toBe('https://example.com/revoke');
    expect(init.method).toBe('POST');
    // no ContentNegotiation -> no Accept header
    expect(init.headers).toEqual({ 'Content-Type': 'application/x-www-form-urlencoded' });
    expect(new TextDecoder().decode(init.body as Uint8Array)).toBe('token=a%20b%26c');
  });

  it('exposes the status and raw bytes of an error response', async () => {
    fetchMock.mockResolvedValueOnce(new Response('nope', { status: 404, statusText: 'Not Found' }));
    const response = await Effect.runPromise(jsonClient().get('https://example.com/missing'));
    expect(response.status.value).toBe(404);
    expect(response.status.isSuccess()).toBe(false);
    expect(new TextDecoder().decode(await Effect.runPromise(response.bodyAsBytes()))).toBe('nope');
  });

  it('Logging logs the request and the response body', async () => {
    const log = vi.fn();
    const client = new HttpClient((config) => {
      config.install(Logging, (it) => {
        it.level = LogLevel.BODY;
        it.logger = { log };
      });
    });
    await Effect.runPromise(client.get('https://example.com/x'));
    expect(log).toHaveBeenCalledTimes(2);
    expect(log.mock.calls[0][0]).toBe('REQUEST: https://example.com/x\nMETHOD: GET');
    expect(log.mock.calls[1][0]).toContain('BODY START\n{"id":"1","size":"42","extra":true}\nBODY END');

    const silent = vi.fn();
    const none = new HttpClient((config) => {
      config.install(Logging, (it) => {
        it.level = LogLevel.NONE;
        it.logger = { log: silent };
      });
    });
    await Effect.runPromise(none.get('https://example.com/x'));
    expect(silent).not.toHaveBeenCalled();
  });

  it('failures are defects that tryCatch catches', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const message = await Effect.runPromise(
      tryCatch(
        jsonClient()
          .get('https://example.com/x')
          .pipe(Effect.map(() => 'ok')),
        (e) => (e instanceof Error ? e.message : 'unknown'),
      ),
    );
    expect(message).toBe('Network request failed');

    fetchMock.mockResolvedValueOnce(new Response('not json', { status: 200 }));
    const exit = await Effect.runPromiseExit(
      jsonClient()
        .get('https://example.com/x')
        .pipe(Effect.flatMap((it) => it.body(Dto))),
    );
    expect(Exit.isFailure(exit) && Cause.hasDies(exit.cause)).toBe(true);
  });

  it('HttpTimeout aborts a request after requestTimeoutMillis', async () => {
    fetchMock.mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const client = new HttpClient((config) => {
      config.install(HttpTimeout, (it) => {
        it.requestTimeoutMillis = 10;
      });
    });
    const exit = await Effect.runPromiseExit(client.get('https://example.com/slow'));
    expect(Exit.isFailure(exit)).toBe(true);
    const defect = Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
    expect(defect).toBeInstanceOf(HttpRequestTimeoutException);
    expect((defect as Error).message).toBe(
      'Request timeout has expired [url=https://example.com/slow, request_timeout=10 ms]',
    );
  });
});
