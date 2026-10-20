/**
 * Google Drive backup (Kotlin `DriveBackupUseCase`): connect, back up, list, restore, auto-backup on/off, disconnect.
 * The backup itself is the Ivy backup zip of the legacy `BackupDataUseCase` (`runLegacy`), so the format stays the same
 * as a manual backup. Failures come back as a [DriveResult]: `consentRequired` (access revoked or expired — the screen
 * switches to "Reconnect") or `failure` with the message shown to the user.
 */
import { DateTimeFormatter, Instant, LocalDateTime } from '@js-joda/core';
import * as Effect from 'effect/Effect';
import { Directory, File, Paths } from 'expo-file-system';
import { runLegacy } from '@ivy/core/legacy';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import type { ImportResult } from '@ivy/data/backup/ImportResult';
import { cancelDriveAutoBackup, scheduleDriveAutoBackup } from '../background/autoBackupTask';
import {
  clearDriveBackupPrefs,
  setAutoBackupEnabledPref,
  setBackupFailed,
  setBackupSucceeded,
  setConnected,
  setNeedsReconnect,
} from '../data/driveBackupPrefs';
import { authorize, invalidate, signOut } from '../data/googleAuth';
import * as driveApi from '../data/googleDriveApi';
import { DriveApiException, type DriveFileDto } from '../data/googleDriveApi';

export interface DriveBackup {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Instant | null;
  readonly sizeBytes: number | null;
}

export type DriveBackupError =
  /** Access was revoked or expired; the user must reconnect from the UI. */
  { readonly kind: 'consentRequired' } | { readonly kind: 'failure'; readonly message: string };

export type DriveResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: DriveBackupError };

export const MAX_BACKUPS = 10;
const BACKUP_EXTENSION = '.zip';
const HTTP_UNAUTHORIZED = 401;
const BACKUP_NAME_FORMAT = DateTimeFormatter.ofPattern('yyyy-MM-dd_HH-mm-ss');

class ConsentRequiredException extends Error {
  constructor() {
    super('Google Drive access must be granted again');
    this.name = 'ConsentRequiredException';
  }
}

/** `e.message ?: e::class.java.simpleName` */
export function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message !== '' ? e.message : e.name;
  return String(e);
}

async function driveCatching<T>(block: () => Promise<T>): Promise<DriveResult<T>> {
  try {
    return { ok: true, value: await block() };
  } catch (e) {
    console.error('[drive] Google Drive backup error', e);
    if (e instanceof ConsentRequiredException) return { ok: false, error: { kind: 'consentRequired' } };
    return { ok: false, error: { kind: 'failure', message: errorMessage(e) } };
  }
}

async function accessToken(): Promise<string> {
  const token = await authorize();
  if (token == null) {
    setNeedsReconnect();
    throw new ConsentRequiredException();
  }
  return token;
}

/** Runs [block] with a fresh access token, retrying once with a new token if Google rejects the cached one. */
async function withAccessToken<T>(block: (token: string) => Promise<T>): Promise<T> {
  const token = await accessToken();
  try {
    return await block(token);
  } catch (e) {
    if (!(e instanceof DriveApiException) || e.statusCode !== HTTP_UNAUTHORIZED) throw e;
    await invalidate(token);
    return block(await accessToken());
  }
}

// Manual and automatic backups/restores must never run at the same time
let lockTail: Promise<unknown> = Promise.resolve();

function withLock<T>(block: () => Promise<T>): Promise<T> {
  const run = lockTail.then(block, block);
  lockTail = run.catch(() => undefined);
  return run;
}

/** `context.noBackupFilesDir/drive_backup` — not the cache dir: `BackupDataUseCase` wipes it after export/import. */
function workDir(): Directory {
  const noBackupFilesDir = `${Paths.document.uri.replace(/\/$/, '').replace(/\/files$/, '')}/no_backup`;
  const dir = new Directory(noBackupFilesDir, 'drive_backup');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** `file.delete()` (no exception when the file doesn't exist) */
function deleteQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // java.io.File.delete() returns false instead of throwing
  }
}

function parseInstant(text: string | null): Instant | null {
  if (text == null) return null;
  try {
    return Instant.parse(text);
  } catch {
    return null;
  }
}

/** Kotlin `String.toLongOrNull()` */
function toLongOrNull(text: string | null): number | null {
  return text != null && /^[+-]?\d+$/.test(text) ? Number(text) : null;
}

function toDomain(dto: DriveFileDto): DriveBackup {
  return {
    id: dto.id,
    name: dto.name,
    createdAt: parseInstant(dto.createdTime),
    sizeBytes: toLongOrNull(dto.size),
  };
}

/** Newest first; backups without a date last (Kotlin `sortedByDescending`, nulls smallest; stable). */
function byCreatedAtDescending(a: DriveBackup, b: DriveBackup): number {
  if (a.createdAt == null) return b.createdAt == null ? 0 : 1;
  if (b.createdAt == null) return -1;
  return b.createdAt.compareTo(a.createdAt);
}

/** Call once the user has granted access: saves the connection (with the account email when Drive returns it). */
export function onAuthorized(token: string): Promise<DriveResult<void>> {
  return driveCatching(async () => {
    let email: string | null;
    try {
      email = await driveApi.accountEmail(token);
    } catch (e) {
      if (!(e instanceof DriveApiException)) throw e;
      console.warn("[drive] Couldn't fetch the Google account email", e);
      email = null;
    }
    setConnected(email);
  });
}

export function listBackups(): Promise<DriveResult<DriveBackup[]>> {
  return driveCatching(async () => {
    const files = await withAccessToken((token) => driveApi.listFiles(token));
    return files
      .filter((it) => it.name.endsWith(BACKUP_EXTENSION))
      .map(toDomain)
      .sort(byCreatedAtDescending);
  });
}

async function deleteOldBackups(): Promise<void> {
  const listed = await listBackups();
  if (!listed.ok) return;
  for (const backup of listed.value.slice(MAX_BACKUPS)) {
    try {
      await withAccessToken((token) => driveApi.deleteFile(token, backup.id));
    } catch (e) {
      console.warn(`[drive] Failed to delete old Drive backup ${backup.name}`, e);
    }
  }
}

/** Uploads a new backup zip, keeps the latest [MAX_BACKUPS] and records the result (time or error) in the prefs. */
export function backup(): Promise<DriveResult<DriveBackup>> {
  return withLock(async () => {
    const result = await driveCatching(async () => {
      const now = Instant.now();
      const name = `IvyWalletBackup_${LocalDateTime.now().format(BACKUP_NAME_FORMAT)}${BACKUP_EXTENSION}`;
      const file = new File(workDir(), name);
      try {
        await runLegacy(
          Effect.gen(function* () {
            const useCase = yield* BackupDataUseCase.Tag;
            yield* useCase.exportToFile(file.uri);
          }),
        );
        const uploaded = await withAccessToken((token) => driveApi.upload(token, name, file));
        await deleteOldBackups();
        setBackupSucceeded(now.toEpochMilli());
        return toDomain(uploaded);
      } finally {
        deleteQuietly(file);
      }
    });
    if (!result.ok && result.error.kind === 'failure') setBackupFailed(result.error.message);
    return result;
  });
}

/**
 * Imports the backup on top of the existing data, the same way as importing a backup file: accounts and categories
 * with matching names are merged, everything else is added.
 */
export function restore(backupId: string): Promise<DriveResult<ImportResult>> {
  return withLock(() =>
    driveCatching(async () => {
      const file = new File(workDir(), `restore_${backupId}${BACKUP_EXTENSION}`);
      try {
        await withAccessToken((token) => driveApi.download(token, backupId, file));
        return await runLegacy(
          Effect.gen(function* () {
            const useCase = yield* BackupDataUseCase.Tag;
            return yield* useCase.importBackupFile(file.uri, () => Effect.void);
          }),
        );
      } finally {
        deleteQuietly(file);
      }
    }),
  );
}

function scheduleAutoBackup(): void {
  scheduleDriveAutoBackup().catch((e: unknown) => console.warn('[drive] scheduling auto-backup failed', e));
}

function cancelAutoBackup(): void {
  cancelDriveAutoBackup().catch((e: unknown) => console.warn('[drive] cancelling auto-backup failed', e));
}

export function setAutoBackupEnabled(enabled: boolean): void {
  setAutoBackupEnabledPref(enabled);
  if (enabled) scheduleAutoBackup();
  else cancelAutoBackup();
}

/**
 * Revokes the app's Drive access and forgets the account. Backups already in Drive are kept so the user can restore
 * them after reconnecting.
 */
export async function disconnect(): Promise<void> {
  cancelAutoBackup();
  try {
    const token = await authorize();
    if (token != null) {
      await driveApi.revoke(token);
      await invalidate(token);
    }
    await signOut();
  } catch (e) {
    // Best-effort: the user can also remove access from their Google Account settings
    console.warn('[drive] Failed to revoke Google Drive access', e);
  }
  clearDriveBackupPrefs();
}
