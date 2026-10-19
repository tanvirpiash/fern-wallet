import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { LoanEntity } from '../../entity/LoanEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface LoanDao {
  /** @Query("SELECT * FROM loans WHERE isDeleted = 0 ORDER BY orderNum ASC") */
  findAll(): Effect.Effect<LoanEntity[]>;

  /** @Query("SELECT * FROM loans WHERE isSynced = :synced AND isDeleted = :deleted") */
  findByIsSyncedAndIsDeleted(synced: boolean, deleted?: boolean): Effect.Effect<LoanEntity[]>;

  /** @Query("SELECT * FROM loans WHERE id = :id") */
  findById(id: UUID): Effect.Effect<LoanEntity | null>;

  /** @Query("SELECT MAX(orderNum) FROM loans") */
  findMaxOrderNum(): Effect.Effect<number | null>;
}

export const LoanDao: Injectable<LoanDao> = binding<LoanDao>(
  'com.ivy.data.db.dao.read.LoanDao',
  () => RoomDbModule.provideLoanDao,
);

/** Room-generated implementation. */
export class LoanDao_Impl implements LoanDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<LoanEntity[]> {
    return this.db.query('SELECT * FROM loans WHERE isDeleted = 0 ORDER BY orderNum ASC', {}, LoanEntity);
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Effect.Effect<LoanEntity[]> {
    return this.db.query(
      'SELECT * FROM loans WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
      LoanEntity,
    );
  }

  findById(id: UUID): Effect.Effect<LoanEntity | null> {
    return this.db.queryOne('SELECT * FROM loans WHERE id = :id', { id }, LoanEntity);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return this.db.queryScalar<number | null>('SELECT MAX(orderNum) FROM loans');
  }
}
