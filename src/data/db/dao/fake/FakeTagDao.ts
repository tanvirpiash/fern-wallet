import * as Effect from 'effect/Effect';
import type { UUID } from '@ivy/kotlin/UUID';
import type { TagDao } from '../read/TagDao';
import type { WriteTagDao } from '../write/WriteTagDao';
import type { TagEntity } from '../../entity/TagEntity';

/** @VisibleForTesting */
export class FakeTagDao implements TagDao, WriteTagDao {
  private readonly items: TagEntity[] = [];
  findAll(): Effect.Effect<TagEntity[]> {
    return Effect.sync(() => this.items);
  }

  findByIds(id: UUID): Effect.Effect<TagEntity | null>;
  findByIds(ids: readonly UUID[]): Effect.Effect<TagEntity[]>;
  findByIds(arg: UUID | readonly UUID[]): Effect.Effect<TagEntity | null> | Effect.Effect<TagEntity[]> {
    if (Array.isArray(arg)) {
      return Effect.sync(() => {
        const setOfIds = new Set(arg as readonly UUID[]);
        return this.items.filter((it) => setOfIds.has(it.id));
      });
    }
    return Effect.sync(() => this.items.find((it) => it.id === arg) ?? null);
  }

  findByText(text: string): Effect.Effect<TagEntity[]> {
    // `text.toLowerCase(Locale.current)`
    return Effect.sync(() => this.items.filter((it) => it.name.includes(text.toLowerCase())));
  }

  findTagsByAssociatedIds(_ids: readonly UUID[]): Effect.Effect<Map<UUID, TagEntity[]>> {
    return Effect.sync(() => new Map());
  }

  findTagsByAssociatedId(_id: UUID): Effect.Effect<TagEntity[]> {
    return Effect.sync(() => []);
  }

  save(value: TagEntity): Effect.Effect<void>;
  save(value: readonly TagEntity[]): Effect.Effect<void>;
  save(value: TagEntity | readonly TagEntity[]): Effect.Effect<void> {
    return Effect.sync(() => {
      if (Array.isArray(value)) this.items.push(...(value as readonly TagEntity[]));
      else this.items.push(value as TagEntity);
    });
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.id === id));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.length = 0;
    });
  }
}

/** Kotlin `MutableList.removeIf` (in place) */
function removeIf<T>(items: T[], predicate: (it: T) => boolean): void {
  for (let i = items.length - 1; i >= 0; i--) if (predicate(items[i])) items.splice(i, 1);
}
