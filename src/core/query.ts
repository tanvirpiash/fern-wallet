/**
 * TanStack Query for the app's local data. Queries read SQLite and declare the tables they read in `meta.tables`;
 * every write announces its tables (`@fern/core/db/database` `onTablesChanged`) and the queries reading them refetch.
 * Settings-backed queries list the settings they read in `meta.settings` (prefs / data store keys; `*suffix` for a
 * family of keys) and refetch when one of them changes (`test/settingKeys.test.ts` checks the lists against what
 * the loaders read). A change of the "Time zone" setting, or clearing all settings, refetches every query: days,
 * months and "today" of all date-based data move with it.
 *
 *   useQuery({ queryKey: ['accounts'], meta: { tables: ['accounts'] }, queryFn: loadAccounts })
 *
 * A refetch keeps the parts of the data that didn't change (same objects, so memoized rows skip rendering): TanStack's
 * structural sharing, extended to js-joda values (`sharePrevious`).
 */
import { Temporal, TemporalAmount, ZoneId } from '@js-joda/core';
import { QueryClient, type Query } from '@tanstack/react-query';
import { onTablesChanged, tableVersion } from '@fern/core/db/database';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { today, zone } from '@fern/core/time/clock';

export interface QueryMeta extends Record<string, unknown> {
  /** tables this query reads (lower-case) */
  readonly tables?: readonly string[];
  /** the settings it reads (prefs / data store keys; `*suffix` matches every key ending with the suffix) */
  readonly settings?: readonly string[];
  /** depends on the current time, not only the day (balances up to now, due lists): refetched when the app is back */
  readonly now?: boolean;
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: QueryMeta;
  }
}

/** js-joda values are immutable, so an equal one can stand in for the other. */
function isJodaValue(value: object): value is { equals(other: unknown): boolean } {
  return value instanceof Temporal || value instanceof TemporalAmount || value instanceof ZoneId;
}

function isPlainObject(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * `next`, with every part equal to the same part of `prev` replaced by that part of `prev` (`prev` itself when all is
 * equal): TanStack's `replaceEqualDeep`, plus js-joda values compared with `equals` (TanStack keeps only plain objects
 * and arrays, so every transaction with an `Instant` was a new object after any refetch). Other class instances
 * (`Money`, `Map`…) are taken from `next`. Copies only what changed.
 */
export function shareEqual(prev: unknown, next: unknown, depth = 0): unknown {
  if (prev === next) return prev;
  if (typeof prev !== 'object' || typeof next !== 'object' || prev === null || next === null || depth > 500)
    return next;
  if (Array.isArray(prev)) return Array.isArray(next) ? shareArray(prev, next, depth) : next;
  if (isPlainObject(prev)) {
    return isPlainObject(next)
      ? shareObject(prev as Record<string, unknown>, next as Record<string, unknown>, depth)
      : next;
  }
  return isJodaValue(prev) && prev.constructor === next.constructor && prev.equals(next) ? prev : next;
}

/** One value of `shareEqual`: a primitive or a different object of `next` without the recursive call. */
function shareValue(p: unknown, n: unknown, depth: number): unknown {
  return p === n ? p : typeof n === 'object' && n !== null ? shareEqual(p, n, depth + 1) : n;
}

function shareArray(prev: readonly unknown[], next: readonly unknown[], depth: number): unknown {
  let copy: unknown[] | null = prev.length === next.length ? null : [];
  for (let i = 0; i < next.length; i++) {
    const value = shareValue(prev[i], next[i], depth);
    if (copy === null && value !== prev[i]) copy = prev.slice(0, i);
    if (copy !== null) copy.push(value);
  }
  return copy ?? prev;
}

/** `target[key] = value` as an own property, also for a `__proto__` key (parsed JSON may have one). */
function setOwn(target: Record<string, unknown>, key: string, value: unknown): void {
  if (key === '__proto__')
    Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
  else target[key] = value;
}

function shareObject(
  prev: Readonly<Record<string, unknown>>,
  next: Readonly<Record<string, unknown>>,
  depth: number,
): unknown {
  const keys = Object.keys(next);
  let copy: Record<string, unknown> | null = null;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    const p = prev[key];
    const value = shareValue(p, next[key], depth);
    if (copy === null && (value !== p || (p === undefined && !Object.hasOwn(prev, key)))) {
      copy = {};
      for (let j = 0; j < i; j++) setOwn(copy, keys[j]!, prev[keys[j]!]);
    }
    if (copy !== null) setOwn(copy, key, value);
  }
  if (copy !== null) return copy;
  if (keys.length === Object.keys(prev).length) return prev;
  // `prev` has keys `next` doesn't: `next`'s keys with the (equal) values of `prev`
  const trimmed: Record<string, unknown> = {};
  for (const key of keys) setOwn(trimmed, key, prev[key]);
  return trimmed;
}

/** The day and zone each query result was loaded in. */
const loadedIn = new WeakMap<object, string>();

/**
 * Query `structuralSharing`: `shareEqual(prev, next)` while the zone and today's date are the ones `prev` was loaded
 * in. After a new day or zone the new data is kept whole, like before: what rows compute from a date during render
 * ("Today", due styles, dates in the zone) is cached by the React Compiler per date object, so it must change.
 */
export function sharePrevious(prev: unknown, next: unknown): unknown {
  const clock = `${zone().id()} ${today().toString()}`;
  const shared =
    typeof prev === 'object' && prev !== null && loadedIn.get(prev) === clock ? shareEqual(prev, next) : next;
  if (typeof shared === 'object' && shared !== null) loadedIn.set(shared, clock);
  return shared;
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // local data: never "offline", never stale on its own — writes invalidate it
      networkMode: 'always',
      staleTime: Infinity,
      retry: false,
      structuralSharing: sharePrevious,
    },
    mutations: { networkMode: 'always' },
  },
});

/** The write counts of `tables`: differs once any of them was written. */
function versionsOf(tables: readonly string[]): string {
  return tables.map(tableVersion).join(',');
}

/** At most this many reads in a row of `readSettled` (writes arriving all the time, e.g. an import in batches). */
const SETTLED_READS = 5;

/**
 * Runs `read` again while one of `tables` was written during it, so its result includes every write announced before
 * it resolves. For a read many callers join (a shared query read with `fetchQuery`): one that joins after a write
 * must not get data from before it.
 */
export async function readSettled<T>(tables: readonly string[], read: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const before = versionsOf(tables);
    const value = await read();
    if (versionsOf(tables) === before || attempt >= SETTLED_READS) return value;
  }
}

function readsAny(query: Query, tables: ReadonlySet<string>): boolean {
  return query.meta?.tables?.some((t) => tables.has(t.toLowerCase())) ?? false;
}

/** Whether a `meta.settings` entry covers `key`: the key itself, or `*suffix` for the keys ending with it. */
export function settingMatches(declared: string, key: string): boolean {
  return declared.startsWith('*') ? key.endsWith(declared.slice(1)) : declared === key;
}

function readsSetting(query: Query, keys: readonly string[]): boolean {
  return query.meta?.settings?.some((declared) => keys.some((key) => settingMatches(declared, key))) ?? false;
}

/** The keys whose values differ between two data store snapshots. */
function changedKeys(before: Readonly<Record<string, unknown>>, after: Readonly<Record<string, unknown>>): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
}

let bridged = false;

/** Connects database and settings changes to query invalidation (once). */
export function connectQueryInvalidation(): void {
  if (bridged) return;
  bridged = true;
  onTablesChanged((tables) => {
    void queryClient.invalidateQueries({ predicate: (q) => readsAny(q, tables) });
  });
  // A write during a fetch: TanStack restarts the fetch of a shown query that has data, but a prefetch, a first load
  // or a query read only through `fetchQuery` keeps its fetch, which then stores data from before the write as fresh
  // (it clears the stale mark). Such a result is marked stale again (and refetched where shown).
  const fetchStarts = new WeakMap<Query, string>();
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated') return;
    const tables = event.query.meta?.tables;
    if (tables == null) return;
    if (event.action.type === 'fetch') fetchStarts.set(event.query, versionsOf(tables));
    else if (event.action.type === 'success') {
      const started = fetchStarts.get(event.query);
      fetchStarts.delete(event.query);
      if (started != null && started !== versionsOf(tables)) {
        const { queryKey } = event.query;
        // after this update is done: not from inside the cache's own notification
        void Promise.resolve().then(() => queryClient.invalidateQueries({ queryKey, exact: true }));
      }
    }
  });
  const settingsChanged = (keys: readonly string[]) => {
    if (keys.length === 0) return;
    void queryClient.invalidateQueries({ predicate: (q) => readsSetting(q, keys) });
  };
  prefs.subscribe((key) => {
    // `null` = all settings cleared (the time zone too)
    if (key === PrefKey.timeZone || key === null) void queryClient.invalidateQueries();
    else settingsChanged([key]);
  });
  let dataStoreValues = appDataStore.snapshot();
  appDataStore.subscribe((values) => {
    const keys = changedKeys(dataStoreValues, values);
    dataStoreValues = values;
    settingsChanged(keys);
  });
}
