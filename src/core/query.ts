/**
 * TanStack Query for the app's local data. Queries read SQLite and declare the tables they read in `meta.tables`;
 * every write announces its tables (`@fern/core/db/database` `onTablesChanged`) and the queries reading them refetch.
 * Settings-backed queries use `meta.settings: true` and refetch on any settings change. A change of the "Time zone"
 * setting refetches every query: days, months and "today" of all date-based data move with it.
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
  /** reads settings (prefs / data store) */
  readonly settings?: boolean;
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

let bridged = false;

/** Connects database and settings changes to query invalidation (once). */
export function connectQueryInvalidation(): void {
  if (bridged) return;
  bridged = true;
  onTablesChanged((tables) => {
    void queryClient.invalidateQueries({ predicate: (q) => readsAny(q, tables) });
  });
  const settingsChanged = () => {
    void queryClient.invalidateQueries({ predicate: (q) => q.meta?.settings === true });
  };
  prefs.subscribe((key) => {
    // `null` = all settings cleared (the time zone too)
    if (key === PrefKey.timeZone || key === null) void queryClient.invalidateQueries();
    else settingsChanged();
  });
  appDataStore.subscribe(settingsChanged);
}
