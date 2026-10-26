/**
 * The Drive backup state (Kotlin `DriveBackupPrefs`): kept in the app's data store (`datastore:ivy_wallet_datastore_v1`)
 * under the same keys and JSON values as earlier builds (booleans, the last backup as epoch millis, strings), so
 * connected users stay connected after an update.
 */
import { appDataStore } from '@fern/core/storage/jsonStore';

export interface DriveBackupSettings {
  readonly connected: boolean;
  readonly accountEmail: string | null;
  readonly needsReconnect: boolean;
  readonly autoBackupEnabled: boolean;
  /** epoch millis */
  readonly lastBackupAt: number | null;
  readonly lastError: string | null;
}

export const DriveBackupKeys = {
  connected: 'drive_backup_connected',
  accountEmail: 'drive_backup_account_email',
  needsReconnect: 'drive_backup_needs_reconnect',
  autoBackupEnabled: 'drive_backup_auto_enabled',
  lastBackupEpochMs: 'drive_backup_last_backup_epoch_ms',
  lastError: 'drive_backup_last_error',
} as const;

export function readDriveBackupSettings(): DriveBackupSettings {
  return {
    connected: appDataStore.get<boolean>(DriveBackupKeys.connected) ?? false,
    accountEmail: appDataStore.get<string>(DriveBackupKeys.accountEmail),
    needsReconnect: appDataStore.get<boolean>(DriveBackupKeys.needsReconnect) ?? false,
    autoBackupEnabled: appDataStore.get<boolean>(DriveBackupKeys.autoBackupEnabled) ?? false,
    lastBackupAt: appDataStore.get<number>(DriveBackupKeys.lastBackupEpochMs),
    lastError: appDataStore.get<string>(DriveBackupKeys.lastError),
  };
}

/** Connected (again); the email is only replaced when known. */
export function setConnected(accountEmail: string | null): void {
  appDataStore.update({
    [DriveBackupKeys.connected]: true,
    [DriveBackupKeys.needsReconnect]: false,
    ...(accountEmail != null ? { [DriveBackupKeys.accountEmail]: accountEmail } : {}),
  });
}

export function setNeedsReconnect(): void {
  appDataStore.update({ [DriveBackupKeys.needsReconnect]: true });
}

export function setAutoBackupEnabledPref(enabled: boolean): void {
  appDataStore.update({ [DriveBackupKeys.autoBackupEnabled]: enabled });
}

export function setBackupSucceeded(atEpochMs: number): void {
  appDataStore.update({ [DriveBackupKeys.lastBackupEpochMs]: atEpochMs, [DriveBackupKeys.lastError]: undefined });
}

export function setBackupFailed(error: string): void {
  appDataStore.update({ [DriveBackupKeys.lastError]: error });
}

/** Forgets every Drive backup key (other data store values stay). */
export function clearDriveBackupPrefs(): void {
  appDataStore.update(Object.fromEntries(Object.values(DriveBackupKeys).map((k) => [k, undefined])));
}
