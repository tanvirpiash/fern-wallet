/**
 * A minimal Google Drive v3 REST client limited to the hidden "appDataFolder" space (Kotlin `GoogleDriveApi` on its
 * dedicated Ktor client: JSON `Accept` header on every request, no logging so tokens and the user's financial data
 * never reach the log). Timeouts: 60 s like Kotlin, plus time for the bytes sent / received (`requestTimeoutMs`) —
 * Kotlin's flat 60 s failed big backups on slow networks.
 * @see https://developers.google.com/drive/api/guides/appdata
 */
import * as Crypto from 'expo-crypto';
import type { File } from 'expo-file-system';
import { strToU8 } from 'fflate';

export class DriveApiException extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'DriveApiException';
  }
}

/** Ktor's `HttpRequestTimeoutException` (same message as earlier builds; shown in the error toast). */
export class DriveRequestTimeoutException extends Error {
  constructor(url: string, timeoutMillis: number) {
    super(`Request timeout has expired [url=${url}, request_timeout=${timeoutMillis} ms]`);
    this.name = 'HttpRequestTimeoutException';
  }
}

export interface DriveFileDto {
  readonly id: string;
  readonly name: string;
  readonly createdTime: string | null;
  /** Drive v3 returns the size as a string */
  readonly size: string | null;
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const APP_DATA_FOLDER = 'appDataFolder';
const FILE_FIELDS = 'id,name,createdTime,size';
const MAX_PAGE_SIZE = 100;
const MAX_ERROR_LENGTH = 300;
const TIMEOUT_MS = 60_000;
/** 1 s more per this many bytes (a connection of 400 kbit/s still makes it) */
const BYTES_PER_EXTRA_SECOND = 50_000;
const MAX_TIMEOUT_MS = 15 * 60_000;

/** The time a request may take that sends or receives `bytes`: 60 s + 1 s per 50 KB, at most 15 minutes. */
export function requestTimeoutMs(bytes: number): number {
  return Math.min(TIMEOUT_MS + Math.ceil(bytes / BYTES_PER_EXTRA_SECOND) * 1000, MAX_TIMEOUT_MS);
}

type Params = readonly (readonly [string, string | number])[];

/** `k=v&…`, each part `encodeURIComponent`-encoded (the URLs earlier builds sent). */
function encodeParams(params: Params): string {
  return params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
}

function withQuery(url: string, params: Params): string {
  return params.length === 0 ? url : `${url}?${encodeParams(params)}`;
}

interface Request {
  readonly method: 'GET' | 'POST' | 'DELETE';
  readonly url: string;
  readonly accessToken?: string;
  readonly contentType?: string;
  readonly body?: Uint8Array | string;
}

/** Sends the request; a non-2xx status throws [DriveApiException] with the start of the response body. */
async function send<T>(
  { method, url, accessToken, contentType, body }: Request,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken != null) headers.Authorization = `Bearer ${accessToken}`;
  if (contentType != null) headers['Content-Type'] = contentType;
  const controller = new AbortController();
  const bodyBytes = typeof body === 'string' ? body.length : (body?.length ?? 0);
  const response = await timed(
    fetch(url, { method, headers, body, signal: controller.signal }),
    requestTimeoutMs(bodyBytes),
    url,
    controller,
  );
  if (response.status < 200 || response.status >= 300) {
    const text = await timed(response.text(), TIMEOUT_MS, url, controller);
    throw new DriveApiException(
      response.status,
      `Google Drive error ${response.status}: ${text.slice(0, MAX_ERROR_LENGTH)}`,
    );
  }
  // the response body (a downloaded backup) gets its own time, by its length (unknown: the longest)
  const length = Number.parseInt(response.headers.get('content-length') ?? '', 10);
  return timed(read(response), Number.isFinite(length) ? requestTimeoutMs(length) : MAX_TIMEOUT_MS, url, controller);
}

/**
 * `work`, or [DriveRequestTimeoutException] after `timeoutMs` (the request is aborted). React Native has no
 * `AbortSignal.timeout`; racing also covers a body read that an abort doesn't end.
 */
function timed<T>(work: Promise<T>, timeoutMs: number, url: string, controller: AbortController): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new DriveRequestTimeoutException(url, timeoutMs));
    }, timeoutMs);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

async function json(response: Response): Promise<Record<string, unknown>> {
  const body: unknown = await response.json();
  if (body == null || typeof body !== 'object') throw new Error(`Unexpected Google Drive response: ${String(body)}`);
  return body as Record<string, unknown>;
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function toFileDto(value: unknown): DriveFileDto {
  const v = (value ?? {}) as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.name !== 'string') {
    throw new Error(`Unexpected Google Drive file: ${JSON.stringify(value)}`);
  }
  return { id: v.id, name: v.name, createdTime: optionalString(v.createdTime), size: optionalString(v.size) };
}

export async function accountEmail(accessToken: string): Promise<string | null> {
  const body = await send(
    {
      method: 'GET',
      url: withQuery(`${DRIVE_API}/about`, [['fields', 'user(emailAddress)']]),
      accessToken,
    },
    json,
  );
  const user = body.user as Record<string, unknown> | null | undefined;
  return optionalString(user?.emailAddress);
}

/**
 * Every file in the app data folder, newest first: page after page while Drive returns a `nextPageToken` (a page may
 * hold fewer files than asked for before the end; reading only the first one missed backups for restore and for the
 * "keep the latest 10" cleanup).
 * @see https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list
 */
export async function listFiles(accessToken: string): Promise<DriveFileDto[]> {
  const all: DriveFileDto[] = [];
  let pageToken: string | null = null;
  do {
    const body = await send(
      {
        method: 'GET',
        url: withQuery(`${DRIVE_API}/files`, [
          ['spaces', APP_DATA_FOLDER],
          ['fields', `nextPageToken,files(${FILE_FIELDS})`],
          ['orderBy', 'createdTime desc'],
          ['pageSize', MAX_PAGE_SIZE],
          ...(pageToken != null ? ([['pageToken', pageToken]] as const) : []),
        ]),
        accessToken,
      },
      json,
    );
    const files = body.files;
    if (Array.isArray(files)) all.push(...files.map(toFileDto));
    const next = optionalString(body.nextPageToken);
    // a token Drive repeats would loop forever
    pageToken = next != null && next !== '' && next !== pageToken ? next : null;
  } while (pageToken != null);
  return all;
}

/** The multipart/related upload body: JSON metadata part, then the zip bytes. */
export function multipartBody(boundary: string, name: string, bytes: Uint8Array): Uint8Array {
  const metadata = JSON.stringify({ name, parents: [APP_DATA_FOLDER] });
  const parts = [
    strToU8(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`),
    strToU8(`${metadata}\r\n`),
    strToU8(`--${boundary}\r\nContent-Type: application/zip\r\n\r\n`),
    bytes,
    strToU8(`\r\n--${boundary}--\r\n`),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export async function upload(accessToken: string, name: string, file: File): Promise<DriveFileDto> {
  const boundary = `fern_wallet_${Crypto.randomUUID()}`;
  const uploaded: unknown = await send(
    {
      method: 'POST',
      url: withQuery(`${DRIVE_UPLOAD_API}/files`, [
        ['uploadType', 'multipart'],
        ['fields', FILE_FIELDS],
      ]),
      accessToken,
      contentType: `multipart/related; boundary=${boundary}`,
      body: multipartBody(boundary, name, await file.bytes()),
    },
    (response) => response.json(),
  );
  return toFileDto(uploaded);
}

export async function download(accessToken: string, fileId: string, destination: File): Promise<void> {
  const body = await send(
    {
      method: 'GET',
      url: withQuery(`${DRIVE_API}/files/${fileId}`, [['alt', 'media']]),
      accessToken,
    },
    (response) => response.arrayBuffer(),
  );
  const bytes = new Uint8Array(body);
  if (!destination.exists) destination.create({ intermediates: true });
  await destination.write(bytes);
}

export async function deleteFile(accessToken: string, fileId: string): Promise<void> {
  await send({ method: 'DELETE', url: `${DRIVE_API}/files/${fileId}`, accessToken }, async () => undefined);
}

/** Revokes the app's access to the user's Google Account. */
export async function revoke(accessToken: string): Promise<void> {
  await send(
    {
      method: 'POST',
      url: OAUTH_REVOKE_URL,
      contentType: 'application/x-www-form-urlencoded',
      body: encodeParams([['token', accessToken]]),
    },
    async () => undefined,
  );
}
