/**
 * Equivalence of "delete all data" with Kotlin `LogoutLogic.logout()` (old unit through the real app runtime): the
 * same tables are emptied and the same settings removed — the other prefs files and kv-store items are kept.
 */
import Storage from 'expo-sqlite/kv-store';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { at, plannedAndLoans, seed, tag, link } from '../../../../test/repositoryDataSets';
import { dumpTables } from '../../../../test/tableDump';
import { execute } from '@ivy/core/db/database';
import { runLegacy } from '@ivy/core/legacy';
import { appDataStore } from '@ivy/core/storage/jsonStore';
import { PrefKey, prefs, prefsFile } from '@ivy/core/storage/prefs';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { saveMany as saveBudgets } from '@ivy/features/budgets/data/budgets';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { logout } from './logout';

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

describe('delete all data (LogoutLogic)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  it('same tables emptied, same settings removed', async () => {
    await seedEverything();
    const seeded = await dumpTables();
    await runLegacy(LogoutLogic.Tag.use((it) => it.logout()));
    const oldTables = await dumpTables();
    const oldStorage = storage();

    await seedEverything();
    await logout();
    expect(await dumpTables()).toEqual(oldTables);
    expect(storage()).toEqual(oldStorage);
    expect(appDataStore.snapshot()).toEqual({});
    expect(prefs.getBoolean(PrefKey.onboardingCompleted, false)).toBe(false);

    // the data set filled every table
    expect(Object.values(seeded).every((rows) => rows.length > 0)).toBe(true);
    expect(Object.values(oldTables).every((rows) => rows.length === 0)).toBe(true);
    expect(oldStorage).toEqual({
      'datastore:ivy_wallet_datastore_v1': '{}',
      'prefs:other_file:kept': JSON.stringify({ t: 'b', v: true }),
      unrelated: 'kept',
    });
  });
});
