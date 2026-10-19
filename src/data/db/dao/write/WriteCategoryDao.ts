import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { CategoryEntity } from '../../entity/CategoryEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteCategoryDao {
  /** @Upsert */
  save(value: CategoryEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(values: readonly CategoryEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM categories WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM categories") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteCategoryDao: Injectable<WriteCategoryDao> = binding<WriteCategoryDao>(
  'com.ivy.data.db.dao.write.WriteCategoryDao',
  () => RoomDbModule.provideWriteCategoryDao,
);

/** Room-generated implementation. */
export class WriteCategoryDao_Impl implements WriteCategoryDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: CategoryEntity): Effect.Effect<void> {
    return this.db.upsert(CategoryEntity, value);
  }

  saveMany(values: readonly CategoryEntity[]): Effect.Effect<void> {
    return this.db.upsert(CategoryEntity, values);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM categories WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM categories');
  }
}
