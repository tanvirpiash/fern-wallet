import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { chunked, groupBy, mapNotNull, sortedByDescending } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { DataWriteEvent } from '../DataObserver';
import { TagAssociationDao } from '../db/dao/read/TagAssociationDao';
import { TagDao } from '../db/dao/read/TagDao';
import { WriteTagAssociationDao } from '../db/dao/write/WriteTagAssociationDao';
import { WriteTagDao } from '../db/dao/write/WriteTagDao';
import { TagId, type Tag, type TagAssociation } from '../model/Tag';
import { AssociationId } from '../model/primitive/AssociationId';
import { TagMapper } from './mapper/TagMapper';
import { RepositoryMemoFactory, type RepositoryMemo } from './RepositoryMemo';

/** @Singleton */
export class TagRepository {
  static readonly Tag = Context.Service<TagRepository>('com.ivy.data.repository.TagRepository');
  static readonly layer: Layer.Layer<TagRepository> = injectable(
    TagRepository.Tag,
    () =>
      [
        TagMapper,
        TagDao,
        TagAssociationDao,
        WriteTagDao,
        WriteTagAssociationDao,
        DispatchersProvider,
        RepositoryMemoFactory,
      ] as const,
    (mapper, tagDao, tagAssociationDao, writeTagDao, writeTagAssociationDao, dispatchersProvider, memoFactory) =>
      new TagRepository(
        mapper,
        tagDao,
        tagAssociationDao,
        writeTagDao,
        writeTagAssociationDao,
        dispatchersProvider,
        memoFactory,
      ),
  );

  private readonly memo: RepositoryMemo<Tag, TagId>;

  constructor(
    private readonly mapper: TagMapper,
    private readonly tagDao: TagDao,
    private readonly tagAssociationDao: TagAssociationDao,
    private readonly writeTagDao: WriteTagDao,
    private readonly writeTagAssociationDao: WriteTagAssociationDao,
    private readonly dispatchersProvider: DispatchersProvider,
    memoFactory: RepositoryMemoFactory,
  ) {
    this.memo = memoFactory.createMemo<Tag, TagId>(
      /* table = */ 'tags',
      /* getDataWriteSaveEvent = */ (tags) => DataWriteEvent.SaveTags({ tags }),
      /* getDateWriteDeleteEvent = */ (operation) => DataWriteEvent.DeleteTags({ operation }),
    );
  }

  findById(id: TagId): Effect.Effect<Tag | null> {
    return this.memo.findById(id, (it) => this.findByIdOperation(it));
  }

  findByIds(ids: readonly TagId[]): Effect.Effect<Tag[]> {
    return this.memo.findByIds(ids, (it) => this.findByIdOperation(it));
  }

  private findByIdOperation(id: TagId): Effect.Effect<Tag | null> {
    return Effect.map(this.tagDao.findByIds(id.value), (it) =>
      it != null ? Result.getOrNull(this.mapper.toDomain(it)) : null,
    );
  }

  findByAssociatedId(id: AssociationId): Effect.Effect<Tag[]>;
  findByAssociatedId(ids: readonly AssociationId[]): Effect.Effect<Map<AssociationId, Tag[]>>;
  findByAssociatedId(
    arg: AssociationId | readonly AssociationId[],
  ): Effect.Effect<Tag[]> | Effect.Effect<Map<AssociationId, Tag[]>> {
    if (!Array.isArray(arg)) {
      const id = arg as AssociationId;
      return Effect.map(this.tagDao.findTagsByAssociatedId(id.value), (entities) =>
        mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
      );
    }
    const ids = arg as readonly AssociationId[];
    return Effect.gen({ self: this }, function* () {
      const chunks = yield* Effect.all(
        chunked(ids, TagRepository.MAX_SQL_LITE_QUERY_SIZE).map((it) =>
          Effect.map(this.tagDao.findTagsByAssociatedIds(it.map((it) => it.value)), (found) => {
            const result = new Map<AssociationId, Tag[]>();
            for (const [id, tags] of found) {
              const domainTags = mapNotNull(tags, (it) => Result.getOrNull(this.mapper.toDomain(it)));
              result.set(AssociationId(id), domainTags);
            }
            return result;
          }),
        ),
        { concurrency: 'unbounded' },
      );
      const out = new Map<AssociationId, Tag[]>();
      for (const chunk of chunks) for (const [key, value] of chunk) out.set(key, value);
      return out;
    });
  }

  findAll(): Effect.Effect<readonly Tag[]> {
    return this.memo.findAll(
      /* findAllOperation = */ () =>
        Effect.map(this.tagDao.findAll(), (entities) =>
          mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
        ),
      /* sortMemo = */ (self) => sortedByDescending(self, (it) => it.creationTimestamp.epochSecond()),
    );
  }

  findByText(text: string): Effect.Effect<Tag[]> {
    return Effect.map(this.tagDao.findByText(text), (entities) =>
      mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
    );
  }

  findByAllAssociatedIdForTagId(tagIds: readonly TagId[]): Effect.Effect<Map<TagId, TagAssociation[]>> {
    return Effect.map(this.tagAssociationDao.findByAllAssociatedIdForTagId(this.toRawValues(tagIds)), (found) => {
      const result = new Map<TagId, TagAssociation[]>();
      for (const [id, associations] of found) {
        result.set(
          TagId(id),
          associations.map((it) => this.mapper.toDomain(it)),
        );
      }
      return result;
    });
  }

  findByAllTagsForAssociations(): Effect.Effect<Map<AssociationId, TagAssociation[]>> {
    return Effect.map(this.tagAssociationDao.findAll(), (all) => {
      const grouped = groupBy(all, (it) => AssociationId(it.associatedId));
      const result = new Map<AssociationId, TagAssociation[]>();
      for (const [key, value] of grouped)
        result.set(
          key,
          value.map((it) => this.mapper.toDomain(it)),
        );
      return result;
    });
  }

  associateTagToEntity(associationId: AssociationId, tagId: TagId): Effect.Effect<void> {
    return Effect.suspend(() =>
      this.writeTagAssociationDao.save(this.mapper.toEntity(this.mapper.createNewTagAssociation(tagId, associationId))),
    );
  }

  removeTagAssociation(associationId: AssociationId, tagId: TagId): Effect.Effect<void> {
    return this.writeTagAssociationDao.deleteId(/* tagId = */ tagId.value, /* associatedId = */ associationId.value);
  }

  save(value: Tag): Effect.Effect<void> {
    return this.memo.save(value, (it) => this.writeTagDao.save(this.mapper.toEntity(it)));
  }

  deleteById(id: TagId): Effect.Effect<void> {
    return this.memo.deleteById(
      id,
      /* deleteByIdOperation = */ (it) =>
        Effect.gen({ self: this }, function* () {
          yield* this.writeTagAssociationDao.deleteAssociationsByTagId(it.value);
          yield* this.writeTagDao.deleteById(it.value);
        }),
    );
  }

  deleteAll(): Effect.Effect<void> {
    return this.memo.deleteAll(() =>
      Effect.gen({ self: this }, function* () {
        yield* this.writeTagAssociationDao.deleteAll();
        yield* this.writeTagDao.deleteAll();
      }),
    );
  }

  /** `private fun List<TagId>.toRawValues(): List<UUID>` */
  private toRawValues(self: readonly TagId[]): UUID[] {
    return self.map((it) => it.value);
  }

  private static readonly MAX_SQL_LITE_QUERY_SIZE = 999;
}
