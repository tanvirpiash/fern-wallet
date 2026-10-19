import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { TagEntity } from '../../entity/TagEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteTagDao {
  /** @Upsert */
  save(value: TagEntity): Effect.Effect<void>;
  /** @Insert(onConflict = OnConflictStrategy.REPLACE) */
  save(value: readonly TagEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM tags WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM tags") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteTagDao: Injectable<WriteTagDao> = binding<WriteTagDao>(
  'com.ivy.data.db.dao.write.WriteTagDao',
  () => RoomDbModule.provideWriteTagDao,
);

/** Room-generated implementation. */
export class WriteTagDao_Impl implements WriteTagDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: TagEntity | readonly TagEntity[]): Effect.Effect<void> {
    if (Array.isArray(value)) return this.db.insertReplace(TagEntity, value as readonly TagEntity[]);
    return this.db.upsert(TagEntity, value as TagEntity);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags');
  }
}
