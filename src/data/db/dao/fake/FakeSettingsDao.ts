import * as Effect from 'effect/Effect';
import { TODO } from '@ivy/kotlin/Kotlin';
import { first, firstOrNull } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { SettingsDao } from '../read/SettingsDao';
import type { WriteSettingsDao } from '../write/WriteSettingsDao';
import type { SettingsEntity } from '../../entity/SettingsEntity';

/** @VisibleForTesting */
export class FakeSettingsDao implements SettingsDao, WriteSettingsDao {
  private readonly items: SettingsEntity[] = [];

  findFirst(): Effect.Effect<SettingsEntity> {
    return Effect.sync(() => first(this.items));
  }

  findFirstOrNull(): Effect.Effect<SettingsEntity | null> {
    return Effect.sync(() => firstOrNull(this.items));
  }

  findAll(): Effect.Effect<SettingsEntity[]> {
    return Effect.sync(() => this.items);
  }

  findById(id: UUID): Effect.Effect<SettingsEntity | null> {
    return Effect.sync(() => firstOrNull(this.items, (it) => it.id === id));
  }

  save(value: SettingsEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.push(value);
    });
  }

  saveMany(value: readonly SettingsEntity[]): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.push(...value);
    });
  }

  deleteById(_id: UUID): Effect.Effect<void> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.length = 0;
    });
  }
}
