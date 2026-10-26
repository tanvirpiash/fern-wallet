import { beforeEach, describe, expect, it, vi } from 'vitest';

// The old item names are the storage format of installs up to v1.4.1.
const OLD_PREFS = 'prefs:ivy_wallet_prefs:';
const OLD_DATA_STORE = 'datastore:ivy_wallet_datastore_v1';
const isOld = (key: string): boolean => key.startsWith(OLD_PREFS) || key === OLD_DATA_STORE;

type KvStore = typeof import('expo-sqlite/kv-store').default;

/** A fresh module graph (fresh kv-store, stores not loaded yet), so the items can be seeded before the stores load. */
async function freshStorage(): Promise<KvStore> {
  vi.resetModules();
  return (await import('expo-sqlite/kv-store')).default;
}

function seedV141(storage: KvStore): void {
  storage.setItemSync(`${OLD_PREFS}lock_app`, '{"t":"b","v":true}');
  storage.setItemSync(`${OLD_PREFS}onboarding_completed`, '{"t":"b","v":true}');
  storage.setItemSync(`${OLD_PREFS}time_zone`, '{"t":"s","v":"Asia/Dhaka"}');
  storage.setItemSync(`${OLD_PREFS}start_date_of_month`, '{"t":"i","v":5}');
  storage.setItemSync(
    OLD_DATA_STORE,
    JSON.stringify({
      drive_backup_connected: true,
      drive_backup_account_email: 'me@example.com',
      legal_accepted: true,
    }),
  );
  storage.setItemSync('prefs:other_file:kept', '{"t":"b","v":true}');
}

describe('moving the settings to their Fern item names (installs up to v1.4.1)', () => {
  beforeEach(() => vi.resetModules());

  it('the settings survive the update: app lock, onboarding, time zone, Drive connection; old items are gone', async () => {
    const storage = await freshStorage();
    seedV141(storage);

    const { prefs, PrefKey } = await import('@fern/core/storage/prefs');
    const { appDataStore } = await import('@fern/core/storage/jsonStore');
    const { readDriveBackupSettings } = await import('@fern/features/drive-backup/data/driveBackupPrefs');

    expect(prefs.getBoolean(PrefKey.lockApp, false)).toBe(true);
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(true);
    expect(prefs.getString(PrefKey.timeZone, null)).toBe('Asia/Dhaka');
    expect(prefs.getInt(PrefKey.startDateOfMonth, 1)).toBe(5);
    expect(appDataStore.get('legal_accepted')).toBe(true);
    expect(readDriveBackupSettings()).toMatchObject({ connected: true, accountEmail: 'me@example.com' });
    expect(storage.getAllKeysSync().filter(isOld)).toEqual([]);
    expect(storage.getItemSync('prefs:other_file:kept')).toBe('{"t":"b","v":true}');
  });

  it('the data store loaded first moves the prefs too (either module can load first)', async () => {
    const storage = await freshStorage();
    seedV141(storage);
    const { appDataStore } = await import('@fern/core/storage/jsonStore');
    expect(appDataStore.get('drive_backup_connected')).toBe(true);
    expect(storage.getItemSync('prefs:fern_wallet_prefs:lock_app')).toBe('{"t":"b","v":true}');
  });

  it('a move interrupted after copying some items copies again from the old items', async () => {
    const storage = await freshStorage();
    seedV141(storage);
    // the earlier start copied one item, then stopped before deleting anything
    storage.setItemSync('prefs:fern_wallet_prefs:lock_app', '{"t":"b","v":true}');
    const { moveOldStorageKeys } = await import('@fern/core/storage/storageKeyMove');
    moveOldStorageKeys();
    expect(storage.getItemSync('prefs:fern_wallet_prefs:time_zone')).toBe('{"t":"s","v":"Asia/Dhaka"}');
    expect(storage.getItemSync('datastore:fern_wallet_datastore_v1')).toContain('me@example.com');
    expect(storage.getAllKeysSync().filter(isOld)).toEqual([]);
  });

  it('nothing to move: new and already moved installs are left alone', async () => {
    const storage = await freshStorage();
    storage.setItemSync('prefs:fern_wallet_prefs:lock_app', '{"t":"b","v":false}');
    const { moveOldStorageKeys } = await import('@fern/core/storage/storageKeyMove');
    moveOldStorageKeys();
    expect(storage.getAllKeysSync()).toEqual(['prefs:fern_wallet_prefs:lock_app']);
    expect(storage.getItemSync('prefs:fern_wallet_prefs:lock_app')).toBe('{"t":"b","v":false}');
  });
});
