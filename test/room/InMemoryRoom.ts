/**
 * An `IvyRoomDatabase` on a fresh in-memory database created from the current schema (no migrations), installed as
 * the app database (`setDatabaseForTests`). Close it with `closeInMemoryDatabase()`.
 */
import { openDatabaseSync } from 'expo-sqlite';
import { RoomDatabase } from '@ivy/android/room/Room';
import { getDb, prepareDatabase, setDatabaseForTests } from '@ivy/core/db/database';
import { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';

export function inMemoryIvyRoomDatabase(): Promise<IvyRoomDatabase> {
  const db = openDatabaseSync(':memory:');
  prepareDatabase(db);
  setDatabaseForTests(db);
  return Promise.resolve(new IvyRoomDatabase(new RoomDatabase()));
}

export function closeInMemoryDatabase(): void {
  getDb().closeSync();
  setDatabaseForTests(null);
}
