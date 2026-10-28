/** Request timeouts of the Drive client: they grow with the size of what's transferred. */
import { File, Paths } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { download, listFiles, requestTimeoutMs, upload } from './googleDriveApi';

const MB = 1_000_000;
const never = () => new Promise<never>(() => undefined);

/** Settles `promise` into a result that can be checked while time is advanced. */
function track<T>(promise: Promise<T>) {
  const state: { done: boolean; error: unknown } = { done: false, error: null };
  promise.then(
    () => (state.done = true),
    (e: unknown) => {
      state.done = true;
      state.error = e;
    },
  );
  return state;
}

describe('Drive request timeouts', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('60 s plus 1 s per 50 KB, capped at 15 minutes', () => {
    expect(requestTimeoutMs(0)).toBe(60_000);
    expect(requestTimeoutMs(50_000)).toBe(61_000);
    expect(requestTimeoutMs(5 * MB)).toBe(160_000);
    expect(requestTimeoutMs(500 * MB)).toBe(900_000);
  });

  it('a big upload gets more than 60 s; a stalled one still fails', async () => {
    const zip = new File(Paths.cache, 'big-upload.zip');
    zip.write(new Uint8Array(5 * MB));
    vi.stubGlobal('fetch', vi.fn(never));
    const state = track(upload('token', 'FernWalletBackup_x.zip', zip));
    await vi.advanceTimersByTimeAsync(120_000);
    expect(state.done).toBe(false); // was: failed after 60 s on a slow network
    await vi.advanceTimersByTimeAsync(42_000);
    expect(state.done).toBe(true);
    expect(String(state.error)).toMatch(/Request timeout has expired .*request_timeout=161000 ms/);
    zip.delete();
  });

  it('a download whose body stalls fails (the body read was not covered), scaled by its length', async () => {
    const stalledBody = new Response(null, { status: 200, headers: { 'Content-Length': String(2 * MB) } });
    vi.spyOn(stalledBody, 'arrayBuffer').mockImplementation(never);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => stalledBody),
    );
    const state = track(download('token', 'id', new File(Paths.cache, 'restore.zip')));
    await vi.advanceTimersByTimeAsync(99_000);
    expect(state.done).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(String(state.error)).toMatch(/request_timeout=100000 ms/);
  });

  it('small requests keep the 60 s timeout', async () => {
    vi.stubGlobal('fetch', vi.fn(never));
    const state = track(listFiles('token'));
    await vi.advanceTimersByTimeAsync(60_001);
    expect(String(state.error)).toMatch(/request_timeout=60000 ms/);
  });
});

describe('listFiles', () => {
  afterEach(() => vi.unstubAllGlobals());

  const page = (files: readonly string[], nextPageToken?: string) =>
    new Response(JSON.stringify({ files: files.map((id) => ({ id, name: `${id}.zip` })), nextPageToken }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  it('reads every page (a short page with a token is not the end) and asks for the token', async () => {
    const fetcher = vi
      .fn<(url: string) => Promise<Response>>()
      .mockResolvedValueOnce(page(['a'], 'two'))
      .mockResolvedValueOnce(page([], 'three'))
      .mockResolvedValueOnce(page(['b', 'c']));
    vi.stubGlobal('fetch', fetcher);

    expect((await listFiles('token')).map((it) => it.id)).toEqual(['a', 'b', 'c']);
    const urls = fetcher.mock.calls.map(([url]) => decodeURIComponent(url));
    expect(urls).toHaveLength(3);
    expect(urls[0]).toContain('fields=nextPageToken,files(id,name,createdTime,size)');
    expect(urls[0]).not.toContain('pageToken=');
    expect(urls[1]).toContain('pageToken=two');
    expect(urls[2]).toContain('pageToken=three');
  });

  it('stops when Drive repeats a page token', async () => {
    const fetcher = vi.fn(async () => page(['a'], 'same'));
    vi.stubGlobal('fetch', fetcher);
    expect((await listFiles('token')).map((it) => it.id)).toEqual(['a', 'a']);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
