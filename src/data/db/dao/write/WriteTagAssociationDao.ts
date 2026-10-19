import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { TagAssociationEntity } from '../../entity/TagAssociationEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteTagAssociationDao {
  /** @Insert(onConflict = OnConflictStrategy.REPLACE) */
  save(value: TagAssociationEntity): Effect.Effect<void>;
  /** @Insert(onConflict = OnConflictStrategy.REPLACE) */
  save(value: readonly TagAssociationEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM tags_association") */
  deleteAll(): Effect.Effect<void>;

  /** @Query("DELETE FROM tags_association WHERE tagId = :tagId AND associatedId = :associatedId") */
  deleteId(tagId: UUID, associatedId: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM tags_association WHERE tagId = :tagId") */
  deleteAssociationsByTagId(tagId: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM tags_association WHERE associatedId = :associatedId") */
  deleteAssociationsByAssociateId(associatedId: UUID): Effect.Effect<void>;
}

export const WriteTagAssociationDao: Injectable<WriteTagAssociationDao> = binding<WriteTagAssociationDao>(
  'com.ivy.data.db.dao.write.WriteTagAssociationDao',
  () => RoomDbModule.provideWriteTagAssociationDao,
);

/** Room-generated implementation. */
export class WriteTagAssociationDao_Impl implements WriteTagAssociationDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: TagAssociationEntity | readonly TagAssociationEntity[]): Effect.Effect<void> {
    return this.db.insertReplace(TagAssociationEntity, value);
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags_association');
  }

  deleteId(tagId: UUID, associatedId: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags_association WHERE tagId = :tagId AND associatedId = :associatedId', {
      tagId,
      associatedId,
    });
  }

  deleteAssociationsByTagId(tagId: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags_association WHERE tagId = :tagId', { tagId });
  }

  deleteAssociationsByAssociateId(associatedId: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM tags_association WHERE associatedId = :associatedId', { associatedId });
  }
}
