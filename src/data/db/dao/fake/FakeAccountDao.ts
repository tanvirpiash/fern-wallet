import * as Effect from 'effect/Effect';
import { maxOfOrNull } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { AccountDao } from '../read/AccountDao';
import type { WriteAccountDao } from '../write/WriteAccountDao';
import type { AccountEntity } from '../../entity/AccountEntity';

/** @VisibleForTesting */
export class FakeAccountDao implements AccountDao, WriteAccountDao {
  private readonly accounts = new Map<UUID, AccountEntity>();

  findAll(deleted = false): Effect.Effect<AccountEntity[]> {
    return Effect.sync(() => [...this.accounts.values()].filter((it) => it.isDeleted === deleted));
  }

  findById(id: UUID): Effect.Effect<AccountEntity | null> {
    return Effect.sync(() => this.accounts.get(id) ?? null);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return Effect.sync(() => maxOfOrNull(this.accounts.values(), (entity) => entity.orderNum));
  }

  save(value: AccountEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      this.accounts.set(value.id, value);
    });
  }

  saveMany(values: readonly AccountEntity[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      for (const it of values) yield* this.save(it);
    });
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return Effect.sync(() => {
      this.accounts.delete(id);
    });
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.accounts.clear();
    });
  }
}
