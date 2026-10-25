/**
 * "Delete all data" (Kotlin `LogoutLogic.logout()`): every table emptied, the app's SharedPreferences file and the
 * DataStore cleared — other prefs files and kv-store items are kept.
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this test ran the old `LogoutLogic` (real app runtime) and
 * `logout` on the same seeded data and compared every table and every kv-store item — equal; the expectations below
 * are the old unit's result.
 */
import Storage from 'expo-sqlite/kv-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { at, link, plannedAndLoans, seed, tag } from '../../../../test/repositoryDataSets';
import { APP_TABLES, dumpTables } from '../../../../test/tableDump';
import { initSelectedPeriod, setDataBackupCompleted, setSelectedPeriod, useAppContext } from '@ivy/core/appContext';
import { execute } from '@ivy/core/db/database';
import { currentMonthPeriod, incrementMonthPeriod } from '@ivy/core/time/period';
import { appDataStore } from '@ivy/core/storage/jsonStore';
import { PrefKey, prefs, prefsFile } from '@ivy/core/storage/prefs';
import { saveMany as saveBudgets } from '@ivy/features/budgets/data/budgets';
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
      'datastore:ivy_wallet_datastore_v1': '{}',
      'prefs:other_file:kept': JSON.stringify({ t: 'b', v: true }),
      unrelated: 'kept',
    });
    expect(appDataStore.snapshot()).toEqual({});
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(false);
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
