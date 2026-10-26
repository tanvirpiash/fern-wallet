import { beforeEach, describe, expect, it, vi } from 'vitest';

const STORAGE_KEY = 'datastore:fern_wallet_datastore_v1';

describe('Drive backup prefs', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('reads the data store item earlier builds wrote (connected, auto backup on)', async () => {
    const Storage = (await import('expo-sqlite/kv-store')).default;
    Storage.setItemSync(
      STORAGE_KEY,
      JSON.stringify({
        drive_backup_connected: true,
        drive_backup_account_email: 'me@example.com',
        drive_backup_needs_reconnect: false,
        drive_backup_auto_enabled: true,
        drive_backup_last_backup_epoch_ms: 1_727_000_000_000,
        drive_backup_last_error: 'boom',
        other_feature_flag: true,
      }),
    );
    const { readDriveBackupSettings } = await import('./driveBackupPrefs');
    expect(readDriveBackupSettings()).toEqual({
      connected: true,
      accountEmail: 'me@example.com',
      needsReconnect: false,
      autoBackupEnabled: true,
      lastBackupAt: 1_727_000_000_000,
      lastError: 'boom',
    });
  });

  it('reads a data store item without the reconnect / last backup keys (defaults)', async () => {
    // What the old DataStore-based writer (now deleted) stored: the same kv-store key and JSON object.
    const Storage = (await import('expo-sqlite/kv-store')).default;
    Storage.setItemSync(
      STORAGE_KEY,
      JSON.stringify({
        drive_backup_connected: true,
        drive_backup_auto_enabled: true,
        drive_backup_account_email: 'a@b.c',
      }),
    );
    const prefs = await import('./driveBackupPrefs');
    expect(prefs.readDriveBackupSettings()).toMatchObject({
      connected: true,
      autoBackupEnabled: true,
      accountEmail: 'a@b.c',
      needsReconnect: false,
      lastBackupAt: null,
    });
  });

  it('writes the same keys and JSON values', async () => {
    const Storage = (await import('expo-sqlite/kv-store')).default;
    const prefs = await import('./driveBackupPrefs');
    const raw = () => JSON.parse(Storage.getItemSync(STORAGE_KEY) ?? '{}') as Record<string, unknown>;

    prefs.setConnected(null);
    expect(raw()).toEqual({ drive_backup_connected: true, drive_backup_needs_reconnect: false });
    prefs.setConnected('x@y.z');
    prefs.setAutoBackupEnabledPref(true);
    prefs.setBackupFailed('offline');
    prefs.setNeedsReconnect();
    expect(raw()).toEqual({
      drive_backup_connected: true,
      drive_backup_needs_reconnect: true,
      drive_backup_account_email: 'x@y.z',
      drive_backup_auto_enabled: true,
      drive_backup_last_error: 'offline',
    });
    prefs.setBackupSucceeded(1000);
    expect(raw()).not.toHaveProperty('drive_backup_last_error');
    expect(raw().drive_backup_last_backup_epoch_ms).toBe(1000);
  });

  it('clear forgets only the Drive keys', async () => {
    const { appDataStore } = await import('@fern/core/storage/jsonStore');
    const prefs = await import('./driveBackupPrefs');
    appDataStore.update({ legal_accepted: true });
    prefs.setConnected('x@y.z');
    prefs.setAutoBackupEnabledPref(true);
    prefs.clearDriveBackupPrefs();
    expect(appDataStore.snapshot()).toEqual({ legal_accepted: true });
    expect(prefs.readDriveBackupSettings().connected).toBe(false);
  });
});
