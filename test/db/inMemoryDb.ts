/**
 * A fresh in-memory app database created from the current schema (no migrations), installed as the app database
 * (`setDatabaseForTests`). Close it with `closeInMemoryDatabase()`.
 */
import { openDatabaseSync } from 'expo-sqlite';
import { configureTransactionChecks, getDb, prepareDatabase, setDatabaseForTests } from '@fern/core/db/database';

// a database call stuck behind its own transaction fails within a test's time
configureTransactionChecks({ waitLimitMs: 1_500 });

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
