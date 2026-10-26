/**
 * Google Drive backup (Kotlin `DriveBackupUseCase`): connect, back up, list, restore, auto-backup on/off, disconnect.
 * The backup itself is the Ivy backup zip (`features/backup`), so the format stays the same as a manual backup. Failures come back as a [DriveResult]: `consentRequired` (access revoked or expired — the screen
 * switches to "Reconnect") or `failure` with the message shown to the user.
 */
import { DateTimeFormatter, Instant } from '@js-joda/core';
import { Directory, File, Paths } from 'expo-file-system';
import { nowInstant, nowLocal } from '@fern/core/time/clock';
import { t } from '@fern/core/i18n';
import { exportBackup, importBackupOrThrow } from '@fern/features/backup/logic/backup';
import { BackupFormatError } from '@fern/features/backup/logic/backupFormat';
import type { ImportResult } from '@fern/features/backup/logic/importResult';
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

/**
 * `files/drive_backup` for the zip being uploaded / downloaded (deleted right after). Kotlin used
 * `noBackupFilesDir`, but expo-file-system may only write in `files/` and `cache/` (anything else: "Missing 'WRITE'
 * permission"); not the cache dir: the backup export/import wipes it. Android auto-backup is off (`allowBackup`).
 */
function workDir(): Directory {
  const dir = new Directory(Paths.document, 'drive_backup');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * The work folder, emptied first: a zip left by a backup / restore that the system killed (its `finally` never ran)
 * would otherwise stay in `files/` for good. Only called under [withLock], so nothing else is using it.
 */
function cleanWorkDir(): Directory {
  const dir = workDir();
  try {
    for (const it of dir.list()) {
      try {
        it.delete();
      } catch {
        // ignored
      }
    }
  } catch {
    // ignored
  }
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
      const now = nowInstant();
      // the file name's date-time is in the app zone
      const name = `IvyWalletBackup_${nowLocal().format(BACKUP_NAME_FORMAT)}${BACKUP_EXTENSION}`;
      const file = new File(cleanWorkDir(), name);
      try {
        await exportBackup(file.uri);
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
 * with matching names are merged, everything else is added. A file that isn't a valid backup fails the restore
 * (departing from Kotlin, which reported "restored 0 transactions").
 */
export function restore(backupId: string): Promise<DriveResult<ImportResult>> {
  return withLock(() =>
    driveCatching(async () => {
      const file = new File(cleanWorkDir(), `restore_${backupId}${BACKUP_EXTENSION}`);
      try {
        await withAccessToken((token) => driveApi.download(token, backupId, file));
        try {
          return await importBackupOrThrow(file.uri);
        } catch (e) {
          // not "restored 0 transactions": the file is damaged or isn't a backup (nothing was imported)
          if (e instanceof BackupFormatError) throw new Error(t('drive_backup_invalid_file'), { cause: e });
          throw e;
        }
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
 * them after reconnecting. Each step is best effort, and the local ones always happen: the auto-backup task is
 * unregistered, the token dropped from Google Play services' cache, the account signed out, the Drive settings
 * forgotten (before, a failing revoke — e.g. offline — skipped the sign-out). Revoking is a network call: with
 * `waitForRevoke: false` ("delete all data") it finishes in the background (the user can also remove the access in
 * their Google Account settings).
 */
export async function disconnect({ waitForRevoke = true }: { waitForRevoke?: boolean } = {}): Promise<void> {
  await cancelDriveAutoBackup().catch((e: unknown) => console.warn('[drive] cancelling auto-backup failed', e));
  let token: string | null = null;
  try {
    token = await authorize();
  } catch (e) {
    console.warn('[drive] No Google Drive token to revoke', e);
  }
  if (token != null) await invalidate(token);
  try {
    await signOut();
  } catch (e) {
    console.warn('[drive] Google sign-out failed', e);
  }
  clearDriveBackupPrefs();
  if (token != null) {
    const revoking = driveApi
      .revoke(token)
      .catch((e: unknown) => console.warn('[drive] Failed to revoke Google Drive access', e));
    if (waitForRevoke) await revoking;
  }
}
