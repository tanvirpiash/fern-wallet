import * as Effect from 'effect/Effect';
import { indexOfFirst, maxOfOrNull } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { CategoryDao } from '../read/CategoryDao';
import type { WriteCategoryDao } from '../write/WriteCategoryDao';
import type { CategoryEntity } from '../../entity/CategoryEntity';

/** @VisibleForTesting */
export class FakeCategoryDao implements CategoryDao, WriteCategoryDao {
  private readonly items: CategoryEntity[] = [];

  findAll(deleted = false): Effect.Effect<CategoryEntity[]> {
    return Effect.sync(() => this.items.filter((it) => it.isDeleted === deleted));
  }

  findById(id: UUID): Effect.Effect<CategoryEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.id === id) ?? null);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return Effect.sync(() => maxOfOrNull(this.items, (it) => it.orderNum));
  }

  save(value: CategoryEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      const existingItemIndex = indexOfFirst(this.items, (it) => it.id === value.id);
      if (existingItemIndex > -1) {
        this.items[existingItemIndex] = value;
      } else {
        this.items.push(value);
      }
    });
  }

  saveMany(values: readonly CategoryEntity[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      for (const it of values) yield* this.save(it);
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
