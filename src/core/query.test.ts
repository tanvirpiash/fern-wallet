import { QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../test/db/inMemoryDb';
import { appDb, type Db, queryColumn, transaction } from './db/database';
import { connectQueryInvalidation, queryClient } from './query';
import { appDataStore } from './storage/jsonStore';
import { PrefKey, prefs } from './storage/prefs';

const insertCategory = (id: string, db: Db = appDb) =>
  db.execute(
    "INSERT INTO categories (name, color, icon, orderNum, isSynced, isDeleted, id) VALUES ('c', 0, NULL, 0, 0, 0, :id)",
    { id },
  );

/** An active query (like a mounted screen) reading `tables`; returns its latest data. */
function observe<T>(key: string, meta: { tables?: string[]; settings?: string[] }, queryFn: () => Promise<T>) {
  const observer = new QueryObserver(queryClient, { queryKey: [key], meta, queryFn });
  const unsubscribe = observer.subscribe(() => undefined);
  return { data: () => observer.getCurrentResult().data, unsubscribe };
}

describe('query invalidation (@fern/core/query)', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    connectQueryInvalidation();
    queryClient.clear();
    prefs.clear();
  });
  afterEach(() => {
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it('a write refetches the queries that read its table, not the others', async () => {
    const reads = { categories: 0, accounts: 0 };
    const categories = observe('c', { tables: ['categories'] }, async () => ++reads.categories);
    const accounts = observe('a', { tables: ['accounts'] }, async () => ++reads.accounts);
    await vi.waitFor(() => expect([categories.data(), accounts.data()]).toEqual([1, 1]));
    await insertCategory('c1');
    await vi.waitFor(() => expect(categories.data()).toBe(2));
    expect(accounts.data()).toBe(1);
    categories.unsubscribe();
    accounts.unsubscribe();
  });

  it('a rolled-back transaction leaves no rows on screen that were never saved', async () => {
    const ids = observe('ids', { tables: ['categories'] }, () => queryColumn<string>('SELECT id FROM categories'));
    await vi.waitFor(() => expect(ids.data()).toEqual([]));
    await expect(
      transaction(async (tx) => {
        await insertCategory('phantom', tx);
        await new Promise((resolve) => setTimeout(resolve, 20));
        throw new Error('second step failed');
      }),
    ).rejects.toThrow('second step failed');
    await new Promise((resolve) => setTimeout(resolve, 20));
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(ids.data()).toEqual([]);
    expect(await queryColumn('SELECT id FROM categories')).toEqual([]);
    ids.unsubscribe();
  });

  it('a committed transaction refetches every table it wrote', async () => {
    const ids = observe('ids', { tables: ['categories'] }, () => queryColumn<string>('SELECT id FROM categories'));
    await vi.waitFor(() => expect(ids.data()).toEqual([]));
    await transaction(async (tx) => {
      await insertCategory('a', tx);
      await insertCategory('b', tx);
    });
    await vi.waitFor(() => expect(ids.data()).toEqual(['a', 'b']));
    ids.unsubscribe();
  });

  it('a settings change refetches the queries that read it; the time zone / clearing everything refetch all', async () => {
    let settingsReads = 0;
    let otherReads = 0;
    let tableReads = 0;
    const s = observe(
      's',
      { settings: [PrefKey.hideCurrentBalance, 'some_flag', `*${PrefKey.cardDismissedSuffix}`] },
      async () => ++settingsReads,
    );
    const o = observe('o', { settings: [PrefKey.hideIncome] }, async () => ++otherReads);
    const t = observe('t', { tables: ['accounts'] }, async () => ++tableReads);
    await vi.waitFor(() => expect([s.data(), o.data(), t.data()]).toEqual([1, 1, 1]));
    prefs.setBoolean(PrefKey.hideCurrentBalance, true);
    await vi.waitFor(() => expect(s.data()).toBe(2));
    appDataStore.update({ some_flag: true });
    await vi.waitFor(() => expect(s.data()).toBe(3));
    prefs.setBoolean(`budgets${PrefKey.cardDismissedSuffix}`, true);
    await vi.waitFor(() => expect(s.data()).toBe(4));
    // a data store write that leaves the flag as it is, and keys nobody reads, refetch nothing
    appDataStore.update({ some_flag: true, other_flag: 1 });
    prefs.setBoolean(PrefKey.lockApp, true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect([s.data(), o.data(), t.data()]).toEqual([4, 1, 1]);
    o.unsubscribe();
    prefs.setString(PrefKey.timeZone, 'Asia/Dhaka');
    await vi.waitFor(() => expect(t.data()).toBe(2));
    prefs.clear();
    await vi.waitFor(() => expect(t.data()).toBe(3));
    s.unsubscribe();
    t.unsubscribe();
  });
});
