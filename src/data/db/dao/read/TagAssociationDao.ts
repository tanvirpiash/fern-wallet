import * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import { getOrPut } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { TagAssociationEntity } from '../../entity/TagAssociationEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface TagAssociationDao {
  /** @Query("SELECT * FROM tags_association") */
  findAll(): Effect.Effect<TagAssociationEntity[]>;

  /** @Query("SELECT * FROM tags_association WHERE tagId = :id") */
  findById(id: UUID): Effect.Effect<TagAssociationEntity | null>;

  /** @Query("SELECT * FROM tags_association WHERE associatedId = :associatedId") */
  findByAssociatedId(associatedId: UUID): Effect.Effect<TagAssociationEntity | null>;

  /** @Query("SELECT * FROM tags_association WHERE tagId in (:tagIds)") — Map<@MapColumn(columnName = "tagId") UUID, List<TagAssociationEntity>> */
  findByAllAssociatedIdForTagId(tagIds: readonly UUID[]): Effect.Effect<Map<UUID, TagAssociationEntity[]>>;
}

export const TagAssociationDao: Injectable<TagAssociationDao> = binding<TagAssociationDao>(
  'com.ivy.data.db.dao.read.TagAssociationDao',
  () => RoomDbModule.provideTagAssociationDao,
);

/** Room-generated implementation. */
export class TagAssociationDao_Impl implements TagAssociationDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<TagAssociationEntity[]> {
    return this.db.query('SELECT * FROM tags_association', {}, TagAssociationEntity);
  }

  findById(id: UUID): Effect.Effect<TagAssociationEntity | null> {
    return this.db.queryOne('SELECT * FROM tags_association WHERE tagId = :id', { id }, TagAssociationEntity);
  }

  findByAssociatedId(associatedId: UUID): Effect.Effect<TagAssociationEntity | null> {
    return this.db.queryOne(
      'SELECT * FROM tags_association WHERE associatedId = :associatedId',
      { associatedId },
      TagAssociationEntity,
    );
  }

  findByAllAssociatedIdForTagId(tagIds: readonly UUID[]): Effect.Effect<Map<UUID, TagAssociationEntity[]>> {
    // Room multimap return (LinkedHashMap keyed by the `tagId` column, in row order)
    return this.db
      .query(
        'SELECT * FROM tags_association WHERE tagId in (:tagIds)',
        { tagIds },
        { fromRow: (row) => [String(row.tagId) as UUID, TagAssociationEntity.fromRow(row)] as const },
      )
      .pipe(
        Effect.map((rows) => {
          const result = new Map<UUID, TagAssociationEntity[]>();
          for (const [key, value] of rows) getOrPut(result, key, () => []).push(value);
          return result;
        }),
      );
  }
}
