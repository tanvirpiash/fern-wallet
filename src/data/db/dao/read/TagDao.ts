import * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import { getOrPut } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { TagEntity } from '../../entity/TagEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface TagDao {
  /** @Query("SELECT * FROM tags ORDER BY orderNum ASC") */
  findAll(): Effect.Effect<TagEntity[]>;

  /** @Query("SELECT * FROM tags WHERE id = :id") */
  findByIds(id: UUID): Effect.Effect<TagEntity | null>;
  /** @Query("SELECT * FROM tags WHERE id in (:ids)") */
  findByIds(ids: readonly UUID[]): Effect.Effect<TagEntity[]>;

  /** @Query("SELECT * FROM tags WHERE name LIKE '%' || :text ||'%'") */
  findByText(text: string): Effect.Effect<TagEntity[]>;

  /**
   * @Query("SELECT tags.*,tags_association.associatedId FROM tags LEFT JOIN tags_association ON tags.id = tags_association.tagId " +
   *   "WHERE associatedId IN (:ids)")
   * @RewriteQueriesToDropUnusedColumns — Map<@MapColumn(columnName = "associatedId") UUID, List<TagEntity>>
   */
  findTagsByAssociatedIds(ids: readonly UUID[]): Effect.Effect<Map<UUID, TagEntity[]>>;

  /** @Query("SELECT tags.* FROM tags JOIN tags_association ON tags.id = tags_association.tagId WHERE associatedId = :id") @RewriteQueriesToDropUnusedColumns */
  findTagsByAssociatedId(id: UUID): Effect.Effect<TagEntity[]>;
}

export const TagDao: Injectable<TagDao> = binding<TagDao>(
  'com.ivy.data.db.dao.read.TagDao',
  () => RoomDbModule.provideTagDao,
);

/** Room-generated implementation. */
export class TagDao_Impl implements TagDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<TagEntity[]> {
    return this.db.query('SELECT * FROM tags ORDER BY orderNum ASC', {}, TagEntity);
  }

  findByIds(id: UUID): Effect.Effect<TagEntity | null>;
  findByIds(ids: readonly UUID[]): Effect.Effect<TagEntity[]>;
  findByIds(arg: UUID | readonly UUID[]): Effect.Effect<TagEntity | null> | Effect.Effect<TagEntity[]> {
    if (Array.isArray(arg)) {
      return this.db.query('SELECT * FROM tags WHERE id in (:ids)', { ids: arg }, TagEntity);
    }
    return this.db.queryOne('SELECT * FROM tags WHERE id = :id', { id: arg }, TagEntity);
  }

  findByText(text: string): Effect.Effect<TagEntity[]> {
    return this.db.query("SELECT * FROM tags WHERE name LIKE '%' || :text ||'%'", { text }, TagEntity);
  }

  findTagsByAssociatedIds(ids: readonly UUID[]): Effect.Effect<Map<UUID, TagEntity[]>> {
    // Room multimap return (LinkedHashMap keyed by the `associatedId` column, in row order)
    return this.db
      .query(
        'SELECT tags.*,tags_association.associatedId FROM tags LEFT JOIN tags_association ON tags.id = tags_association.tagId ' +
          'WHERE associatedId IN (:ids)',
        { ids },
        { fromRow: (row) => [String(row.associatedId) as UUID, TagEntity.fromRow(row)] as const },
      )
      .pipe(
        Effect.map((rows) => {
          const result = new Map<UUID, TagEntity[]>();
          for (const [key, value] of rows) getOrPut(result, key, () => []).push(value);
          return result;
        }),
      );
  }

  findTagsByAssociatedId(id: UUID): Effect.Effect<TagEntity[]> {
    return this.db.query(
      'SELECT tags.* FROM tags JOIN tags_association ON tags.id = tags_association.tagId WHERE associatedId = :id',
      { id },
      TagEntity,
    );
  }
}
