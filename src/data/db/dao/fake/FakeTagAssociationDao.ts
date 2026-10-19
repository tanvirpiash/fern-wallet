import * as Effect from 'effect/Effect';
import { groupBy } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { TagAssociationDao } from '../read/TagAssociationDao';
import type { WriteTagAssociationDao } from '../write/WriteTagAssociationDao';
import type { TagAssociationEntity } from '../../entity/TagAssociationEntity';

/** @VisibleForTesting */
export class FakeTagAssociationDao implements TagAssociationDao, WriteTagAssociationDao {
  private readonly items: TagAssociationEntity[] = [];
  findAll(): Effect.Effect<TagAssociationEntity[]> {
    return Effect.sync(() => this.items);
  }

  findById(id: UUID): Effect.Effect<TagAssociationEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.tagId === id) ?? null);
  }

  findByAssociatedId(associatedId: UUID): Effect.Effect<TagAssociationEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.associatedId === associatedId) ?? null);
  }

  findByAllAssociatedIdForTagId(tagIds: readonly UUID[]): Effect.Effect<Map<UUID, TagAssociationEntity[]>> {
    return Effect.sync(() => {
      const setOfIds = new Set(tagIds);
      return groupBy(
        this.items.filter((it) => setOfIds.has(it.tagId)),
        (it) => it.tagId,
        (it) => it,
      );
    });
  }

  save(value: TagAssociationEntity): Effect.Effect<void>;
  save(value: readonly TagAssociationEntity[]): Effect.Effect<void>;
  save(value: TagAssociationEntity | readonly TagAssociationEntity[]): Effect.Effect<void> {
    return Effect.sync(() => {
      if (Array.isArray(value)) this.items.push(...(value as readonly TagAssociationEntity[]));
      else this.items.push(value as TagAssociationEntity);
    });
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.length = 0;
    });
  }

  deleteId(tagId: UUID, associatedId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.tagId === tagId && it.associatedId === associatedId));
  }

  deleteAssociationsByTagId(tagId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.tagId === tagId));
  }

  deleteAssociationsByAssociateId(associatedId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.associatedId === associatedId));
  }
}

/** Kotlin `MutableList.removeIf` (in place) */
function removeIf<T>(items: T[], predicate: (it: T) => boolean): void {
  for (let i = items.length - 1; i >= 0; i--) if (predicate(items[i])) items.splice(i, 1);
}
