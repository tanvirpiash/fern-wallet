/**
 * `Room.inMemoryDatabaseBuilder(context, IvyRoomDatabase::class.java).build()` for tests: an `IvyRoomDatabase` on a
 * fresh `:memory:` expo-sqlite connection, created from the current schema (no migrations).
 */
import * as Effect from 'effect/Effect';
import { RoomDatabase } from '@ivy/android/room/Room';
import { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import { schema130 } from '@ivy/data/db/schema/Schema130';

export function inMemoryIvyRoomDatabase(): Promise<IvyRoomDatabase> {
  return Effect.runPromise(
    RoomDatabase.open({ name: ':memory:', directory: '', schema: schema130, migrations: [] }).pipe(
      Effect.map((room) => new IvyRoomDatabase(room)),
    ),
  );
}
