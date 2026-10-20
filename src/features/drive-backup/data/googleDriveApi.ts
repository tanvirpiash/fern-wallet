/**
 * A minimal Google Drive v3 REST client limited to the hidden "appDataFolder" space (Kotlin `GoogleDriveApi` on its
 * dedicated Ktor client: JSON `Accept` header on every request, 60 s timeout, no logging so tokens and the user's
 * financial data never reach the log).
 * @see https://developers.google.com/drive/api/guides/appdata
 */
import * as Crypto from 'expo-crypto';
import type { File } from 'expo-file-system';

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
async function send({ method, url, accessToken, contentType, body }: Request): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken != null) headers.Authorization = `Bearer ${accessToken}`;
  if (contentType != null) headers['Content-Type'] = contentType;
  // AbortController + timer (React Native has no AbortSignal.timeout)
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body as BodyInit | undefined,
      signal: controller.signal,
    });
    if (response.status < 200 || response.status >= 300) {
      const text = await response.text();
      throw new DriveApiException(
        response.status,
        `Google Drive error ${response.status}: ${text.slice(0, MAX_ERROR_LENGTH)}`,
      );
    }
    return response;
  } catch (e) {
    if (timedOut) throw new DriveRequestTimeoutException(url, TIMEOUT_MS);
    throw e;
  } finally {
    clearTimeout(timer);
  }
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
  const response = await send({
    method: 'GET',
    url: withQuery(`${DRIVE_API}/about`, [['fields', 'user(emailAddress)']]),
    accessToken,
  });
  const user = (await json(response)).user as Record<string, unknown> | null | undefined;
  return optionalString(user?.emailAddress);
}

export async function listFiles(accessToken: string): Promise<DriveFileDto[]> {
  const response = await send({
    method: 'GET',
    url: withQuery(`${DRIVE_API}/files`, [
      ['spaces', APP_DATA_FOLDER],
      ['fields', `files(${FILE_FIELDS})`],
      ['orderBy', 'createdTime desc'],
      ['pageSize', MAX_PAGE_SIZE],
    ]),
    accessToken,
  });
  const files = (await json(response)).files;
  return Array.isArray(files) ? files.map(toFileDto) : [];
}

/** The multipart/related upload body: JSON metadata part, then the zip bytes. */
export function multipartBody(boundary: string, name: string, bytes: Uint8Array): Uint8Array {
  const utf8 = new TextEncoder();
  const metadata = JSON.stringify({ name, parents: [APP_DATA_FOLDER] });
  const parts = [
    utf8.encode(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`),
    utf8.encode(`${metadata}\r\n`),
    utf8.encode(`--${boundary}\r\nContent-Type: application/zip\r\n\r\n`),
    bytes,
    utf8.encode(`\r\n--${boundary}--\r\n`),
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
  const boundary = `ivy_wallet_${Crypto.randomUUID()}`;
  const response = await send({
    method: 'POST',
    url: withQuery(`${DRIVE_UPLOAD_API}/files`, [
      ['uploadType', 'multipart'],
      ['fields', FILE_FIELDS],
    ]),
    accessToken,
    contentType: `multipart/related; boundary=${boundary}`,
    body: multipartBody(boundary, name, file.bytesSync()),
  });
  return toFileDto(await response.json());
}

export async function download(accessToken: string, fileId: string, destination: File): Promise<void> {
  const response = await send({
    method: 'GET',
    url: withQuery(`${DRIVE_API}/files/${fileId}`, [['alt', 'media']]),
    accessToken,
  });
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!destination.exists) destination.create({ intermediates: true });
  destination.writeSync(bytes);
}

export async function deleteFile(accessToken: string, fileId: string): Promise<void> {
  await send({ method: 'DELETE', url: `${DRIVE_API}/files/${fileId}`, accessToken });
}

/** Revokes the app's access to the user's Google Account. */
export async function revoke(accessToken: string): Promise<void> {
  await send({
    method: 'POST',
    url: OAUTH_REVOKE_URL,
    contentType: 'application/x-www-form-urlencoded',
    body: encodeParams([['token', accessToken]]),
  });
}
