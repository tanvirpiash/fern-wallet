/**
 * Reads kept until a write to their tables: the small lookups loaders repeated many times per load (the valid
 * accounts, the settings row, the exchange rates — Home ran ~40 of them). A cached read is reused while none of its
 * tables was announced as written (`tableVersion`, bumped before any change listener runs, so a query refetching on
 * that change already reads again) and the database is the same connection (tests swap it).
 *
 * Only reads through `appDb` are cached: a transaction's handle sees its own uncommitted writes, and the transaction
 * announces its tables once it ended.
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { appDb, getDb, tableVersion, type Db } from './database';

export function cachedRead<T>(tables: readonly string[], read: (db: Db) => Promise<T>): (db?: Db) => Promise<T> {
  let entry: { readonly connection: SQLiteDatabase; readonly versions: string; readonly value: Promise<T> } | null =
    null;
  return (db = appDb) => {
    if (db !== appDb) return read(db);
    const connection = getDb();
    const versions = tables.map(tableVersion).join(',');
    if (entry != null && entry.connection === connection && entry.versions === versions) return entry.value;
    const value = read(db);
    const current = { connection, versions, value };
    entry = current;
    // a failed read isn't kept
    value.catch(() => {
      if (entry === current) entry = null;
    });
    return value;
  };
}
