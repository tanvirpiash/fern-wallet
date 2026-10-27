import { Instant, LocalDate, ZoneId } from '@js-joda/core';
import * as fc from 'fast-check';
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../test/db/inMemoryDb';
import { appDb, type Db, queryColumn, transaction } from './db/database';
import { Money } from './money/decimal';
import { connectQueryInvalidation, queryClient, readSettled, shareEqual, sharePrevious } from './query';
import { resetClock, setClock } from './time/clock';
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

  it('a shared read joined after a write includes it (readSettled): no balances from before the write', async () => {
    // a slow scan (a big table) of a query read only with fetchQuery, like the shared account balances
    const gates: (() => void)[] = [];
    const slowCount = async (): Promise<number> => {
      const rows = await queryColumn<string>('SELECT id FROM categories');
      await new Promise<void>((resolve) => gates.push(resolve));
      return rows.length;
    };
    const shared = {
      queryKey: ['shared'],
      meta: { tables: ['categories'] },
      queryFn: () => readSettled(['categories'], slowCount),
    };
    await insertCategory('a');
    const first = queryClient.fetchQuery(shared);
    await vi.waitFor(() => expect(gates).toHaveLength(1));
    // a write lands while the scan runs; the next reader joins the scan in flight
    await insertCategory('b');
    const joined = queryClient.fetchQuery(shared);
    gates[0]!();
    // the scan saw the write happen during it and reads again
    await vi.waitFor(() => expect(gates).toHaveLength(2));
    gates[1]!();
    expect(await joined).toBe(2);
    expect(await first).toBe(2);
  });

  it('a prefetch that overlapped a write is stale afterwards (it is read again when shown)', async () => {
    let gate: () => void = () => undefined;
    const ids = (): Promise<string[]> =>
      queryColumn<string>('SELECT id FROM categories').then(
        (rows) => new Promise<string[]>((resolve) => (gate = () => resolve(rows))),
      );
    const prefetch = queryClient.prefetchQuery({ queryKey: ['next'], meta: { tables: ['categories'] }, queryFn: ids });
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(1));
    await insertCategory('late');
    gate();
    await prefetch;
    await vi.waitFor(() => expect(queryClient.getQueryState(['next'])?.isInvalidated).toBe(true));
    expect(queryClient.getQueryData(['next'])).toEqual([]);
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

/** A deep copy that makes new js-joda values too (structuredClone drops their prototype). */
function structuredCloneJoda(value: unknown): unknown {
  if (value instanceof Instant) return Instant.ofEpochSecond(value.epochSecond(), value.nano());
  if (Array.isArray(value)) return value.map(structuredCloneJoda);
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, structuredCloneJoda(v)]));
  return value;
}

describe('a refetch keeps what did not change (structural sharing)', () => {
  const trn = (id: string, amount = 5) => ({
    id,
    amount,
    dateTime: Instant.parse('2026-10-20T09:00:00Z'),
    tags: [{ id: 'tag', name: 'Food' }],
  });
  const load = () => ({ day: LocalDate.of(2026, 10, 20), trns: [trn('a'), trn('b')] });
  afterEach(() => resetClock());

  it('equal js-joda values, objects and arrays are the previous ones; the whole data when nothing changed', () => {
    const prev = load();
    expect(shareEqual(prev, load())).toBe(prev);
  });

  it('a changed row is new, the others and their parts are the previous objects', () => {
    const prev = load();
    const next = load();
    next.trns[1] = trn('b', 6);
    const shared = shareEqual(prev, next) as typeof prev;
    expect(shared).not.toBe(prev);
    expect(shared.day).toBe(prev.day);
    expect(shared.trns[0]).toBe(prev.trns[0]);
    expect(shared.trns[1]).not.toBe(prev.trns[1]);
    expect(shared.trns[1]).toEqual(next.trns[1]);
    expect(shared.trns[1]!.dateTime).toBe(prev.trns[1]!.dateTime);
    expect(shared.trns[1]!.tags).toBe(prev.trns[1]!.tags);
    expect(shared).toEqual(next);
  });

  it('takes values that are equal in another way from the new data: other classes, other js-joda types, extra keys', () => {
    // Money equality is value and scale; a shown amount keeps the new data's own object
    const money = { m: Money.of(1) };
    expect(shareEqual(money, { m: Money.of(1) })).not.toBe(money);
    const prev = { at: LocalDate.of(2026, 1, 1) };
    expect(shareEqual(prev, { at: LocalDate.of(2026, 1, 2) })).toEqual({ at: LocalDate.of(2026, 1, 2) });
    expect(shareEqual([1, 2], [1, 2, 3])).toEqual([1, 2, 3]);
    expect(shareEqual({ a: 1 }, { a: 1, b: undefined })).toEqual({ a: 1, b: undefined });
    expect(Object.keys(shareEqual({ a: 1, b: 2 }, { a: 1 }) as object)).toEqual(['a']);
    expect(shareEqual([1, 2, 3], [1, 2])).toEqual([1, 2]);
    expect(shareEqual([{ x: 1 }, 2], [{ x: 1 }, 3])).toEqual([{ x: 1 }, 3]);
    const proto = JSON.parse('{"__proto__": 1}') as object;
    expect(shareEqual({}, proto)).toEqual(proto);
  });

  it('property: the result equals the new data; equal data gives the previous object', () => {
    const instant = fc.integer({ min: 0, max: 2_000_000_000 }).map((s) => Instant.ofEpochSecond(s));
    const value = fc.letrec((tie) => ({
      v: fc.oneof(
        { depthSize: 'small' },
        fc.jsonValue({ maxDepth: 1 }),
        instant,
        fc.array(tie('v'), { maxLength: 4 }),
        fc.dictionary(fc.constantFrom('a', 'b', 'c'), tie('v'), { maxKeys: 3 }),
      ),
    })).v;
    fc.assert(
      fc.property(value, value, (prev, next) => {
        expect(shareEqual(prev, next)).toEqual(next);
        expect(shareEqual(prev, structuredCloneJoda(prev))).toBe(prev);
      }),
      { numRuns: 2000 },
    );
  });

  it('after a new day or another zone the new data is kept whole (dates computed in render change with it)', () => {
    setClock({ now: Instant.parse('2026-10-20T12:00:00Z'), zone: ZoneId.of('UTC') });
    const first = sharePrevious(undefined, load());
    expect(sharePrevious(first, load())).toBe(first);
    setClock({ now: Instant.parse('2026-10-21T00:30:00Z') });
    const nextDay = load();
    expect(sharePrevious(first, nextDay)).toBe(nextDay);
    expect(sharePrevious(nextDay, load())).toBe(nextDay);
    setClock({ zone: ZoneId.of('Asia/Dhaka') });
    const otherZone = load();
    expect(sharePrevious(nextDay, otherZone)).toBe(otherZone);
  });

  it('is the query default: a refetch with the same rows gives the same data object', async () => {
    const observer = new QueryObserver(queryClient, { queryKey: ['shared'], queryFn: async () => load() });
    const unsubscribe = observer.subscribe(() => undefined);
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toBeDefined());
    const before = observer.getCurrentResult().data;
    await observer.refetch();
    expect(observer.getCurrentResult().data).toBe(before);
    unsubscribe();
    queryClient.clear();
  });
});
