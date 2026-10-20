/**
 * A fresh in-memory app database created from the current schema (no migrations), installed as the app database
 * (`setDatabaseForTests`). Close it with `closeInMemoryDatabase()`.
 */
import { openDatabaseSync } from 'expo-sqlite';
import { getDb, prepareDatabase, setDatabaseForTests } from '@ivy/core/db/database';

export function openInMemoryDatabase(): Promise<void> {
  const db = openDatabaseSync(':memory:');
  prepareDatabase(db);
  setDatabaseForTests(db);
  return Promise.resolve();
}

export function closeInMemoryDatabase(): void {
  getDb().closeSync();
  setDatabaseForTests(null);
}
