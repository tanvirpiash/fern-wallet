import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as Effect from 'effect/Effect';
import * as BackgroundTask from 'expo-background-task';
import { File } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { appDataStore } from '@ivy/core/storage/jsonStore';
import { readDriveBackupSettings, setConnected } from '../data/driveBackupPrefs';
import { DRIVE_APPDATA_SCOPE } from '../data/googleAuth';

// The legacy BackupDataUseCase runs through `runLegacy`: a fake service writes / reads the zip.
const ZIP_BYTES = new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]);
const backupData = vi.hoisted(() => ({
  exported: [] as string[],
  imported: [] as { uri: string; bytes: number[] }[],
}));
const fakeBackupDataUseCase = {
  exportToFile: (uri: string) =>
    Effect.sync(() => {
      backupData.exported.push(uri);
      new File(uri).writeSync(ZIP_BYTES);
    }),
  importBackupFile: (uri: string) =>
    Effect.sync(() => {
      backupData.imported.push({ uri, bytes: Array.from(new File(uri).bytesSync()) });
      return { rowsFound: 0, transactionsImported: 5, accountsImported: 2, categoriesImported: 3, failedRows: [] };
    }),
};
vi.mock('@ivy/core/legacy', () => ({
  runLegacy: (effect: Effect.Effect<unknown, unknown, BackupDataUseCase>) =>
    Effect.runPromise(Effect.provideService(effect, BackupDataUseCase.Tag, fakeBackupDataUseCase as never)),
}));

const { backup, disconnect, listBackups, onAuthorized, restore, setAutoBackupEnabled, MAX_BACKUPS } =
  await import('./driveBackup');

// ---------------------------------------------------------------- Google sign-in + Drive REST stubs

const signedIn = (scopes: string[] = [DRIVE_APPDATA_SCOPE]) =>
  ({
    type: 'success',
    data: { scopes, user: { email: 'me@example.com' }, idToken: null, serverAuthCode: null },
  }) as never;

interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}
let calls: Call[];
let driveFiles: { id: string; name: string; createdTime?: string; size?: string }[];
let rejectTokens: Set<string>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function driveFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = init.method ?? 'GET';
  const headers = (init.headers ?? {}) as Record<string, string>;
  calls.push({ method, url: input, headers, body: init.body });
  const token = headers.Authorization?.replace('Bearer ', '');
  if (token != null && rejectTokens.has(token)) return Promise.resolve(json({ error: 'expired' }, 401));
  const url = new URL(input);
  if (url.pathname === '/drive/v3/about') return Promise.resolve(json({ user: { emailAddress: 'me@example.com' } }));
  if (url.pathname === '/drive/v3/files' && method === 'GET') return Promise.resolve(json({ files: driveFiles }));
  if (url.pathname === '/upload/drive/v3/files') {
    return Promise.resolve(
      json({ id: 'new', name: 'IvyWalletBackup_x.zip', createdTime: '2024-09-25T10:00:00.000Z', size: '7' }),
    );
  }
  if (url.pathname.startsWith('/drive/v3/files/') && method === 'GET') {
    return Promise.resolve(new Response(ZIP_BYTES, { status: 200 }));
  }
  if (method === 'DELETE' || url.hostname === 'oauth2.googleapis.com')
    return Promise.resolve(new Response(null, { status: 204 }));
  return Promise.resolve(json({ error: 'not found' }, 404));
}

describe('Drive backup logic', () => {
  beforeEach(() => {
    calls = [];
    driveFiles = [];
    rejectTokens = new Set();
    backupData.exported = [];
    backupData.imported = [];
    appDataStore.replace({});
    vi.stubGlobal('fetch', vi.fn(driveFetch));
    vi.spyOn(GoogleSignin, 'signInSilently').mockResolvedValue(signedIn());
    vi.spyOn(GoogleSignin, 'getTokens').mockResolvedValue({ accessToken: 'token-1', idToken: '' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('onAuthorized saves the connection with the account email from Drive `about`', async () => {
    expect(await onAuthorized('token-1')).toEqual({ ok: true, value: undefined });
    expect(readDriveBackupSettings()).toMatchObject({ connected: true, accountEmail: 'me@example.com' });
    expect(calls[0]).toMatchObject({
      method: 'GET',
      url: 'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',
      headers: { Accept: 'application/json', Authorization: 'Bearer token-1' },
    });
  });

  it('onAuthorized connects without the email when Drive answers with an error status', async () => {
    rejectTokens.add('token-1');
    expect((await onAuthorized('token-1')).ok).toBe(true);
    expect(readDriveBackupSettings()).toMatchObject({ connected: true, accountEmail: null });
  });

  it('onAuthorized fails on a network error (not connected)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network request failed')));
    expect(await onAuthorized('token-1')).toEqual({
      ok: false,
      error: { kind: 'failure', message: 'Network request failed' },
    });
    expect(readDriveBackupSettings().connected).toBe(false);
  });

  it('lists only zip backups, newest first, with the Drive query of earlier builds', async () => {
    driveFiles = [
      { id: 'a', name: 'IvyWalletBackup_a.zip', createdTime: '2024-01-01T00:00:00Z', size: '2048' },
      { id: 'n', name: 'notes.txt', createdTime: '2024-06-01T00:00:00Z' },
      { id: 'b', name: 'IvyWalletBackup_b.zip', createdTime: '2024-03-01T00:00:00Z', size: 'x' },
      { id: 'c', name: 'IvyWalletBackup_c.zip' },
    ];
    const result = await listBackups();
    expect(result.ok && result.value.map((b) => [b.id, b.sizeBytes])).toEqual([
      ['b', null],
      ['a', 2048],
      ['c', null],
    ]);
    expect(calls[0]!.url).toBe(
      'https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id%2Cname%2CcreatedTime%2Csize)' +
        '&orderBy=createdTime%20desc&pageSize=100',
    );
  });

  it('missing consent → consentRequired and the "needs reconnect" flag', async () => {
    setConnected('me@example.com');
    vi.mocked(GoogleSignin.signInSilently).mockResolvedValue({ type: 'noSavedCredentialFound', data: null });
    expect(await listBackups()).toEqual({ ok: false, error: { kind: 'consentRequired' } });
    expect(readDriveBackupSettings()).toMatchObject({ connected: true, needsReconnect: true });
  });

  it('an account without the Drive scope also needs consent', async () => {
    vi.mocked(GoogleSignin.signInSilently).mockResolvedValue(signedIn(['email']));
    expect(await listBackups()).toEqual({ ok: false, error: { kind: 'consentRequired' } });
  });

  it('retries once with a new token when Google rejects the cached one', async () => {
    rejectTokens.add('token-1');
    const clear = vi.spyOn(GoogleSignin, 'clearCachedAccessToken');
    vi.mocked(GoogleSignin.getTokens)
      .mockResolvedValueOnce({ accessToken: 'token-1', idToken: '' })
      .mockResolvedValueOnce({ accessToken: 'token-2', idToken: '' });
    expect((await listBackups()).ok).toBe(true);
    expect(clear).toHaveBeenCalledWith('token-1');
    expect(calls.map((c) => c.headers.Authorization)).toEqual(['Bearer token-1', 'Bearer token-2']);
  });

  it('backup exports with the legacy use case, uploads multipart, prunes old backups and records the time', async () => {
    driveFiles = Array.from({ length: MAX_BACKUPS + 2 }, (_, i) => ({
      id: `old${i}`,
      name: `IvyWalletBackup_${i}.zip`,
      createdTime: `2024-01-${String(28 - i).padStart(2, '0')}T00:00:00Z`,
    }));
    const before = Date.now();
    const result = await backup();
    expect(result.ok && result.value).toMatchObject({ id: 'new', sizeBytes: 7 });

    expect(backupData.exported).toHaveLength(1);
    expect(backupData.exported[0]).toMatch(
      /\/no_backup\/drive_backup\/IvyWalletBackup_\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d\.zip$/,
    );
    expect(new File(backupData.exported[0]!).exists).toBe(false); // the temp zip is deleted

    const uploadCall = calls.find((c) => c.method === 'POST')!;
    expect(uploadCall.url).toBe(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id%2Cname%2CcreatedTime%2Csize',
    );
    const boundary = /^multipart\/related; boundary=(ivy_wallet_[0-9a-f-]{36})$/.exec(
      uploadCall.headers['Content-Type']!,
    )![1];
    const name = backupData.exported[0]!.split('/').pop();
    const body = uploadCall.body as Uint8Array;
    const text = new TextDecoder().decode(body);
    expect(text).toBe(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        `{"name":"${name}","parents":["appDataFolder"]}\r\n` +
        `--${boundary}\r\nContent-Type: application/zip\r\n\r\n` +
        new TextDecoder().decode(ZIP_BYTES) +
        `\r\n--${boundary}--\r\n`,
    );

    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.url)).toEqual([
      'https://www.googleapis.com/drive/v3/files/old10',
      'https://www.googleapis.com/drive/v3/files/old11',
    ]);
    const settings = readDriveBackupSettings();
    expect(settings.lastBackupAt).toBeGreaterThanOrEqual(before);
    expect(settings.lastError).toBeNull();
  });

  it('a failed backup records the error; a missing consent does not', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ error: 'quota' }, 403)),
    );
    const failed = await backup();
    expect(failed).toEqual({
      ok: false,
      error: { kind: 'failure', message: 'Google Drive error 403: {"error":"quota"}' },
    });
    expect(readDriveBackupSettings().lastError).toBe('Google Drive error 403: {"error":"quota"}');

    appDataStore.replace({});
    vi.mocked(GoogleSignin.signInSilently).mockResolvedValue({ type: 'noSavedCredentialFound', data: null });
    expect(await backup()).toEqual({ ok: false, error: { kind: 'consentRequired' } });
    expect(readDriveBackupSettings().lastError).toBeNull();
  });

  it('restore downloads the backup and imports it with the legacy use case', async () => {
    const result = await restore('file-7');
    expect(result.ok && result.value).toMatchObject({
      transactionsImported: 5,
      accountsImported: 2,
      categoriesImported: 3,
    });
    expect(calls[0]!.url).toBe('https://www.googleapis.com/drive/v3/files/file-7?alt=media');
    expect(backupData.imported).toEqual([
      { uri: expect.stringMatching(/\/no_backup\/drive_backup\/restore_file-7\.zip$/), bytes: Array.from(ZIP_BYTES) },
    ]);
    expect(new File(backupData.imported[0]!.uri).exists).toBe(false);
  });

  it('backups and restores never run at the same time', async () => {
    const order: string[] = [];
    const original = fakeBackupDataUseCase.exportToFile;
    fakeBackupDataUseCase.exportToFile = (uri: string) =>
      Effect.andThen(
        Effect.promise(() => new Promise((r) => setTimeout(r, 20))),
        () => {
          order.push('export');
          return original(uri);
        },
      );
    try {
      const done = Promise.all([
        backup().then(() => order.push('backup done')),
        restore('x').then(() => order.push('restore done')),
      ]);
      await done;
    } finally {
      fakeBackupDataUseCase.exportToFile = original;
    }
    expect(order).toEqual(['export', 'backup done', 'restore done']);
  });

  it('auto backup on/off saves the setting and (un)registers the background task', async () => {
    const register = vi.spyOn(BackgroundTask, 'registerTaskAsync');
    setAutoBackupEnabled(true);
    expect(readDriveBackupSettings().autoBackupEnabled).toBe(true);
    expect(register).toHaveBeenCalledWith('GOOGLE_DRIVE_AUTO_BACKUP_WORK', { minimumInterval: 24 * 60 });
    setAutoBackupEnabled(false);
    expect(readDriveBackupSettings().autoBackupEnabled).toBe(false);
  });

  it('disconnect revokes the token, signs out and forgets the Drive settings (backups in Drive are kept)', async () => {
    setConnected('me@example.com');
    setAutoBackupEnabled(true);
    appDataStore.update({ legal_accepted: true });
    const signOut = vi.spyOn(GoogleSignin, 'signOut');
    await disconnect();
    expect(calls.map((c) => [c.method, c.url, c.headers['Content-Type'], c.body])).toEqual([
      ['POST', 'https://oauth2.googleapis.com/revoke', 'application/x-www-form-urlencoded', 'token=token-1'],
    ]);
    expect(signOut).toHaveBeenCalled();
    expect(appDataStore.snapshot()).toEqual({ legal_accepted: true });
  });

  it('disconnect still forgets the settings when revoking fails', async () => {
    setConnected('me@example.com');
    vi.mocked(GoogleSignin.signInSilently).mockRejectedValue(new Error('play services'));
    await disconnect();
    expect(readDriveBackupSettings().connected).toBe(false);
  });
});
