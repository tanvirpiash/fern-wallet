import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { BudgetEntity } from '../../entity/BudgetEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface BudgetDao {
  /** @Query("SELECT * FROM budgets WHERE isDeleted = 0 ORDER BY orderId ASC") */
  findAll(): Effect.Effect<BudgetEntity[]>;

  /** @Query("SELECT * FROM budgets WHERE isSynced = :synced AND isDeleted = :deleted") */
  findByIsSyncedAndIsDeleted(synced: boolean, deleted?: boolean): Effect.Effect<BudgetEntity[]>;

  /** @Query("SELECT * FROM budgets WHERE id = :id") */
  findById(id: UUID): Effect.Effect<BudgetEntity | null>;

  /** @Query("SELECT MAX(orderId) FROM budgets") */
  findMaxOrderNum(): Effect.Effect<number | null>;
}

export const BudgetDao: Injectable<BudgetDao> = binding<BudgetDao>(
  'com.ivy.data.db.dao.read.BudgetDao',
  () => RoomDbModule.provideBudgetDao,
);

/** Room-generated implementation. */
export class BudgetDao_Impl implements BudgetDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<BudgetEntity[]> {
    return this.db.query('SELECT * FROM budgets WHERE isDeleted = 0 ORDER BY orderId ASC', {}, BudgetEntity);
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Effect.Effect<BudgetEntity[]> {
    return this.db.query(
      'SELECT * FROM budgets WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
      BudgetEntity,
    );
  }

  findById(id: UUID): Effect.Effect<BudgetEntity | null> {
    return this.db.queryOne('SELECT * FROM budgets WHERE id = :id', { id }, BudgetEntity);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return this.db.queryScalar<number | null>('SELECT MAX(orderId) FROM budgets');
  }
}
