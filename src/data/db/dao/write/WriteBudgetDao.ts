import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { BudgetEntity } from '../../entity/BudgetEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteBudgetDao {
  /** @Upsert */
  save(value: BudgetEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly BudgetEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM budgets WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM budgets") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteBudgetDao: Injectable<WriteBudgetDao> = binding<WriteBudgetDao>(
  'com.ivy.data.db.dao.write.WriteBudgetDao',
  () => RoomDbModule.provideWriteBudgetDao,
);

/** Room-generated implementation. */
export class WriteBudgetDao_Impl implements WriteBudgetDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: BudgetEntity): Effect.Effect<void> {
    return this.db.upsert(BudgetEntity, value);
  }

  saveMany(value: readonly BudgetEntity[]): Effect.Effect<void> {
    return this.db.upsert(BudgetEntity, value);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM budgets WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM budgets');
  }
}
