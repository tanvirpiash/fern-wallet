import * as Effect from 'effect/Effect';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { PlannedPaymentRuleDao } from '../read/PlannedPaymentRuleDao';
import type { WritePlannedPaymentRuleDao } from '../write/WritePlannedPaymentRuleDao';
import type { PlannedPaymentRuleEntity } from '../../entity/PlannedPaymentRuleEntity';

/** @VisibleForTesting */
export class FakePlannedPaymentDao implements PlannedPaymentRuleDao, WritePlannedPaymentRuleDao {
  private readonly items: PlannedPaymentRuleEntity[] = [];

  findAll(): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return Effect.sync(() => this.items);
  }

  findByIsSyncedAndIsDeleted(_synced: boolean, _deleted?: boolean): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  findAllByOneTime(_oneTime: boolean): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  findById(id: UUID): Effect.Effect<PlannedPaymentRuleEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.id === id) ?? null);
  }

  countPlannedPayments(): Effect.Effect<number> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  save(value: PlannedPaymentRuleEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.push(value);
    });
  }

  saveMany(values: readonly PlannedPaymentRuleEntity[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      for (const it of values) yield* this.save(it);
    });
  }

  deletedByAccountId(accountId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.accountId === accountId));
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
