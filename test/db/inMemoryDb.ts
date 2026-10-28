/**
 * A fresh in-memory app database created from the current schema, installed as the app database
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

/**
 * The device's timing on the open test database (the stub answers every call at once): each native call answers a
 * macrotask later, in call order, and a read is expo-sqlite's several calls (prepare — slower than a short write —
 * then execute + step), so other calls can run between them.
 */
export function simulateNativeCalls(): void {
  const db = getDb() as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const later = <T>(call: () => Promise<T>, ms = 0): Promise<T> =>
    new Promise((resolve, reject) => setTimeout(() => call().then(resolve, reject), ms));
  for (const name of ['runAsync', 'execAsync']) {
    const now = db[name]!.bind(db);
    db[name] = (...args) => later(() => now(...args));
  }
  for (const name of ['getAllAsync', 'getFirstAsync']) {
    const now = db[name]!.bind(db);
    db[name] = async (...args) => {
      await later(async () => undefined, 2); // prepareAsync
      return later(() => now(...args));
    };
  }
}

export function closeInMemoryDatabase(): void {
  getDb().closeSync();
  setDatabaseForTests(null);
}
