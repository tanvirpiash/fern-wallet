/**
 * Drive backup edge cases with the real backup module (in-memory database): token expiry mid-upload, network and
 * HTTP failures, pruning, restoring damaged / empty backups, temp files.
 */
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Directory, File, Paths } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { createBackupZip } from '@fern/features/backup/logic/backup';
import { findAll as findAllTransactions } from '@fern/features/transactions/data/transactions';
import { seedExisting, seedPrefs } from '../../../../test/backupGolden';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { readDriveBackupSettings } from '../data/driveBackupPrefs';
import { DRIVE_APPDATA_SCOPE } from '../data/googleAuth';
import { backup, listBackups, MAX_BACKUPS, restore } from './driveBackup';

interface Call {
  method: string;
  url: string;
  token: string | undefined;
  body: unknown;
}

let calls: Call[];
let driveFiles: { id: string; name: string; createdTime?: string }[];
let downloads: Map<string, Uint8Array>;
/** per request: a response (or an error to throw) overriding the fake Drive */
let override: ((call: Call) => Response | Error | null) | null;
let deleteStatus: number;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function driveFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method ?? 'GET';
  const headers = (init.headers ?? {}) as Record<string, string>;
  const call = { method, url: input, token: headers.Authorization?.replace('Bearer ', ''), body: init.body };
  calls.push(call);
  const forced = override?.(call) ?? null;
  if (forced instanceof Error) throw forced;
  if (forced != null) return forced;
  const url = new URL(input);
  if (url.pathname === '/drive/v3/files' && method === 'GET') return json({ files: driveFiles });
  if (url.pathname === '/upload/drive/v3/files') {
    return json({ id: 'new', name: 'FernWalletBackup_x.zip', createdTime: '2030-01-01T00:00:00.000Z', size: '1' });
  }
  if (url.pathname.startsWith('/drive/v3/files/') && method === 'GET') {
    const bytes = downloads.get(url.pathname.split('/').pop()!);
    return bytes != null ? new Response(new Uint8Array(bytes), { status: 200 }) : json({ error: 'notFound' }, 404);
  }
  if (method === 'DELETE') return new Response(null, { status: deleteStatus });
  return json({ error: 'not found' }, 404);
}

const workDir = () => new Directory(Paths.document, 'drive_backup');

describe('Drive backup edge cases', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    seedPrefs();
    await seedExisting();
    calls = [];
    driveFiles = [];
    downloads = new Map();
    override = null;
    deleteStatus = 204;
    appDataStore.replace({});
    vi.stubGlobal('fetch', vi.fn(driveFetch));
    vi.spyOn(GoogleSignin, 'signInSilently').mockResolvedValue({
      type: 'success',
      data: { scopes: [DRIVE_APPDATA_SCOPE], user: { email: 'me@example.com' }, idToken: null, serverAuthCode: null },
    } as never);
    let n = 0;
    vi.spyOn(GoogleSignin, 'getTokens').mockImplementation(async () => ({ accessToken: `token-${++n}`, idToken: '' }));
    vi.spyOn(GoogleSignin, 'clearCachedAccessToken').mockResolvedValue(null as never);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    closeInMemoryDatabase();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('token expired mid-upload (401): refreshes the token and uploads the same zip again', async () => {
    let uploads = 0;
    override = (c) => (c.method === 'POST' && ++uploads === 1 ? json({ error: 'expired' }, 401) : null);
    const result = await backup();
    expect(result.ok).toBe(true);
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts.map((c) => c.token)).toEqual(['token-1', 'token-2']);
    expect((posts[1]!.body as Uint8Array).length).toBe((posts[0]!.body as Uint8Array).length);
    expect(workDir().list()).toEqual([]);
  });

  it('a second 401 fails with the message, records it and leaves no temp file', async () => {
    override = (c) => (c.method === 'POST' ? json({ error: 'expired' }, 401) : null);
    const result = await backup();
    expect(result).toEqual({
      ok: false,
      error: { kind: 'failure', message: 'Google Drive error 401: {"error":"expired"}' },
    });
    expect(readDriveBackupSettings().lastError).toBe('Google Drive error 401: {"error":"expired"}');
    expect(workDir().list()).toEqual([]);
  });

  it('network failure during the upload: failure, no temp file, no success time', async () => {
    override = (c) => (c.method === 'POST' ? new TypeError('Network request failed') : null);
    expect(await backup()).toEqual({ ok: false, error: { kind: 'failure', message: 'Network request failed' } });
    expect(readDriveBackupSettings().lastBackupAt).toBeNull();
    expect(workDir().list()).toEqual([]);
  });

  it('the backup list and pruning see the backups on every page of the Drive list', async () => {
    // Drive pages its list (5 per page here): only the first page was read, so the oldest were never deleted
    driveFiles = Array.from({ length: MAX_BACKUPS + 3 }, (_, i) => ({
      id: `b${i}`,
      name: `FernWalletBackup_${i}.zip`,
      createdTime: `2024-01-${String(20 - i).padStart(2, '0')}T00:00:00Z`,
    }));
    override = (c) => {
      const url = new URL(c.url);
      if (url.pathname !== '/drive/v3/files' || c.method !== 'GET') return null;
      const start = Number(url.searchParams.get('pageToken') ?? '0');
      const next = start + 5 < driveFiles.length ? String(start + 5) : undefined;
      return json({ files: driveFiles.slice(start, start + 5), nextPageToken: next });
    };
    const listed = await listBackups();
    expect(listed.ok && listed.value.map((it) => it.id)).toEqual(driveFiles.map((it) => it.id));

    calls = [];
    expect((await backup()).ok).toBe(true);
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/').pop())).toEqual([
      `b${MAX_BACKUPS}`,
      `b${MAX_BACKUPS + 1}`,
      `b${MAX_BACKUPS + 2}`,
    ]);
  });

  it('pruning: 0 backups deletes nothing; a failing list or delete does not fail the backup', async () => {
    expect((await backup()).ok).toBe(true);
    expect(calls.filter((c) => c.method === 'DELETE')).toEqual([]);

    driveFiles = Array.from({ length: MAX_BACKUPS + 1 }, (_, i) => ({
      id: `b${i}`,
      name: `FernWalletBackup_${i}.zip`,
      createdTime: `2024-01-${String(20 - i).padStart(2, '0')}T00:00:00Z`,
    }));
    deleteStatus = 500;
    calls = [];
    expect((await backup()).ok).toBe(true);
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/').pop())).toEqual([`b${MAX_BACKUPS}`]);

    override = (c) => (c.method === 'GET' ? json({ error: 'x' }, 500) : null);
    expect((await backup()).ok).toBe(true);
  });

  it('keeps exactly the latest 10, by creation time, whatever their name (other files are never deleted)', async () => {
    driveFiles = [
      ...Array.from({ length: 12 }, (_, i) => ({
        id: `b${i}`,
        // backups uploaded up to v1.4.1 have the old name; they count (and restore) like the new ones
        name: i % 2 === 0 ? `FernWalletBackup_${i}.zip` : `IvyWalletBackup_${i}.zip`,
        createdTime: `2024-02-${String(20 - i).padStart(2, '0')}T00:00:00Z`,
      })),
      { id: 'other', name: 'notes.txt', createdTime: '2000-01-01T00:00:00Z' },
    ];
    await backup();
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/').pop())).toEqual(['b10', 'b11']);
  });

  it('restores a real backup zip from Drive', async () => {
    const zip = await createBackupZip(); // Cash, Bank, Food, …
    closeInMemoryDatabase();
    await openInMemoryDatabase();
    downloads.set('good', zip);
    const result = await restore('good');
    expect(result.ok && result.value.accountsImported).toBe(2);
    expect(workDir().list()).toEqual([]);
  });

  it('a damaged backup fails the restore (nothing imported) instead of "restored 0 transactions"', async () => {
    downloads.set('html', new TextEncoder().encode('<html>Service unavailable</html>'));
    const result = await restore('html');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.kind).toBe('failure');
    expect(await findAllTransactions()).toEqual([]);
    expect(workDir().list()).toEqual([]);
  });

  it('a download error (404 / network) fails the restore and imports nothing', async () => {
    const missing = await restore('missing');
    expect(missing).toEqual({
      ok: false,
      error: { kind: 'failure', message: 'Google Drive error 404: {"error":"notFound"}' },
    });
    override = () => new TypeError('Network request failed');
    expect((await restore('missing')).ok).toBe(false);
    expect(workDir().list()).toEqual([]);
  });

  it('removes zips left in the work folder by a killed backup / restore', async () => {
    workDir().create({ intermediates: true, idempotent: true });
    const stale = new File(workDir(), 'FernWalletBackup_2020-01-01_00-00-00.zip');
    stale.create();
    stale.write(new Uint8Array([1, 2, 3]));
    expect((await backup()).ok).toBe(true);
    expect(stale.exists).toBe(false);
  });

  it('listing: 0 backups is an empty list', async () => {
    expect(await listBackups()).toEqual({ ok: true, value: [] });
  });
});
