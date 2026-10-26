/**
 * TanStack Query for the app's local data. Queries read SQLite and declare the tables they read in `meta.tables`;
 * every write announces its tables (`@fern/core/db/database` `onTablesChanged`) and the queries reading them refetch.
 * Settings-backed queries list the settings they read in `meta.settings` (prefs / data store keys; `*suffix` for a
 * family of keys) and refetch when one of them changes (`test/settingKeys.test.ts` checks the lists against what
 * the loaders read). A change of the "Time zone" setting, or clearing all settings, refetches every query: days,
 * months and "today" of all date-based data move with it.
 *
 *   useQuery({ queryKey: ['accounts'], meta: { tables: ['accounts'] }, queryFn: loadAccounts })
 */
import { QueryClient, type Query } from '@tanstack/react-query';
import { onTablesChanged } from '@fern/core/db/database';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { PrefKey, prefs } from '@fern/core/storage/prefs';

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

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // local data: never "offline", never stale on its own — writes invalidate it
      networkMode: 'always',
      staleTime: Infinity,
      retry: false,
    },
    mutations: { networkMode: 'always' },
  },
});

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
