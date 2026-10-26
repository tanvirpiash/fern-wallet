/**
 * "Delete all data" (Kotlin `LogoutLogic.logout()`): every table emptied, the app's SharedPreferences file and the
 * DataStore cleared — other prefs files and kv-store items are kept.
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this test ran the old `LogoutLogic` (real app runtime) and
 * `logout` on the same seeded data and compared every table and every kv-store item — equal; the expectations below
 * are the old unit's result.
 */
import Storage from 'expo-sqlite/kv-store';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { registeredTasksStub } from '../../../../test/stubs/expo-background-task';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { at, link, plannedAndLoans, seed, tag } from '../../../../test/repositoryDataSets';
import { APP_TABLES, dumpTables } from '../../../../test/tableDump';
import { initSelectedPeriod, setDataBackupCompleted, setSelectedPeriod, useAppContext } from '@fern/core/appContext';
import { execute } from '@fern/core/db/database';
import { currentMonthPeriod, incrementMonthPeriod } from '@fern/core/time/period';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { PrefKey, prefs, prefsFile } from '@fern/core/storage/prefs';
import { saveMany as saveBudgets } from '@fern/features/budgets/data/budgets';
import { DRIVE_AUTO_BACKUP_TASK } from '@fern/features/drive-backup/background/autoBackupTask';
import { readDriveBackupSettings, setConnected } from '@fern/features/drive-backup/data/driveBackupPrefs';
import { DRIVE_APPDATA_SCOPE } from '@fern/features/drive-backup/data/googleAuth';
import { setAutoBackupEnabled } from '@fern/features/drive-backup/logic/driveBackup';
import { logout, USER_DATA_TABLES } from './logout';

const SET = { ...plannedAndLoans(at('2022-05-20T12:00:00Z')), tags: [tag('t1')], associations: [link('t1', 's1')] };

async function seedEverything(): Promise<void> {
  await seed(SET);
  await saveBudgets([
    {
      name: 'Food',
      amount: 100,
      categoryIdsSerialized: 'food',
      accountIdsSerialized: null,
      isSynced: false,
      isDeleted: false,
      orderId: 0,
      id: 'b1',
    },
  ]);
  await execute(
    "INSERT INTO users (email, authProviderType, firstName, lastName, profilePicture, color, testUser, id) VALUES ('a@b.c', 'GOOGLE', 'A', NULL, NULL, 0, 0, 'u1')",
  );
  Storage.clearSync();
  prefs.setBoolean(PrefKey.onboardingCompleted, true);
  prefs.setBoolean(PrefKey.lockApp, true);
  prefs.setInt(PrefKey.startDateOfMonth, 5);
  prefs.setString(PrefKey.lastSelectedAccountId, 'eur');
  prefsFile('other_file').setBoolean('kept', true);
  appDataStore.update({ feature_sort_categories_ascending: true, legal_accepted: true });
  Storage.setItemSync('unrelated', 'kept');
}

function storage(): Record<string, string | null> {
  return Object.fromEntries(
    Storage.getAllKeysSync()
      .sort()
      .map((k) => [k, Storage.getItemSync(k)]),
  );
}

describe('delete all data (Kotlin LogoutLogic)', () => {
  beforeAll(() => openInMemoryDatabase());
  afterAll(() => closeInMemoryDatabase());

  it('every table emptied, the app settings removed', async () => {
    await seedEverything();
    expect(Object.values(await dumpTables()).every((rows) => rows.length > 0)).toBe(true);

    await logout();
    expect(Object.values(await dumpTables()).every((rows) => rows.length === 0)).toBe(true);
    expect([...USER_DATA_TABLES].sort()).toEqual([...APP_TABLES].sort());
    expect(storage()).toEqual({
      'datastore:fern_wallet_datastore_v1': '{}',
      'prefs:other_file:kept': JSON.stringify({ t: 'b', v: true }),
      unrelated: 'kept',
    });
    expect(appDataStore.snapshot()).toEqual({});
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(false);
  });

  it('disconnects Google Drive: no more auto-backups, the account signed out, its access revoked', async () => {
    // before, the auto-backup task stayed registered and the Google account signed in after "delete all data"
    await seedEverything();
    setConnected('me@example.com');
    setAutoBackupEnabled(true);
    expect(registeredTasksStub.has(DRIVE_AUTO_BACKUP_TASK)).toBe(true);
    vi.spyOn(GoogleSignin, 'signInSilently').mockResolvedValue({
      type: 'success',
      data: { scopes: [DRIVE_APPDATA_SCOPE] } as never,
    });
    vi.spyOn(GoogleSignin, 'getTokens').mockResolvedValue({ accessToken: 'token-1', idToken: '' });
    const clearToken = vi.spyOn(GoogleSignin, 'clearCachedAccessToken');
    const signOut = vi.spyOn(GoogleSignin, 'signOut');
    const fetch = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    try {
      await logout();
      expect(registeredTasksStub.has(DRIVE_AUTO_BACKUP_TASK)).toBe(false);
      expect(clearToken).toHaveBeenCalledWith('token-1');
      expect(signOut).toHaveBeenCalled();
      expect(readDriveBackupSettings()).toMatchObject({
        connected: false,
        accountEmail: null,
        autoBackupEnabled: false,
      });
      await vi.waitFor(() =>
        expect(fetch).toHaveBeenCalledWith('https://oauth2.googleapis.com/revoke', expect.anything()),
      );
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });

  it('deletes the data offline too (revoking Drive access fails quietly)', async () => {
    await seedEverything();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(GoogleSignin, 'signInSilently').mockRejectedValue(new Error('network'));
    const signOut = vi.spyOn(GoogleSignin, 'signOut');
    try {
      await logout();
      expect(Object.values(await dumpTables()).every((rows) => rows.length === 0)).toBe(true);
      expect(signOut).toHaveBeenCalled(); // the local sign-out still happens
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('the session starts over too: current month, start day 1, no "backup done" (no restart needed)', async () => {
    await seedEverything();
    useAppContext.setState({ startDayOfMonth: 5 });
    initSelectedPeriod(5);
    setSelectedPeriod(incrementMonthPeriod(currentMonthPeriod(5).month!, -7, 2025));
    setDataBackupCompleted(true);

    await logout();
    const state = useAppContext.getState();
    expect(state.startDayOfMonth).toBe(1);
    expect(state.dataBackupCompleted).toBe(false);
    // the next Home start (after onboarding) opens the current month again
    expect(initSelectedPeriod(1)).toEqual(currentMonthPeriod(1));
  });
});
