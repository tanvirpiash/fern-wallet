import * as Effect from 'effect/Effect';
import { TODO } from '@ivy/kotlin/Kotlin';
import { maxOfOrNull } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { LoanDao } from '../read/LoanDao';
import type { WriteLoanDao } from '../write/WriteLoanDao';
import type { LoanEntity } from '../../entity/LoanEntity';

/** @VisibleForTesting */
export class FakeLoanDao implements LoanDao, WriteLoanDao {
  private readonly items: LoanEntity[] = [];

  findAll(): Effect.Effect<LoanEntity[]> {
    return Effect.sync(() => this.items);
  }

  findByIsSyncedAndIsDeleted(_synced: boolean, _deleted?: boolean): Effect.Effect<LoanEntity[]> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  findById(id: UUID): Effect.Effect<LoanEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.id === id) ?? null);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return Effect.sync(() => maxOfOrNull(this.items, (it) => it.orderNum));
  }

  save(value: LoanEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.push(value);
    });
  }

  saveMany(values: readonly LoanEntity[]): Effect.Effect<void> {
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
