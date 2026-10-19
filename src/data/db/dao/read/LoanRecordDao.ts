import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { LoanRecordEntity } from '../../entity/LoanRecordEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface LoanRecordDao {
  /** @Query("SELECT * FROM loan_records WHERE isDeleted = 0 ORDER BY dateTime DESC") */
  findAll(): Effect.Effect<LoanRecordEntity[]>;

  /** @Query("SELECT * FROM loan_records WHERE isSynced = :synced AND isDeleted = :deleted") */
  findByIsSyncedAndIsDeleted(synced: boolean, deleted?: boolean): Effect.Effect<LoanRecordEntity[]>;

  /** @Query("SELECT * FROM loan_records WHERE id = :id") */
  findById(id: UUID): Effect.Effect<LoanRecordEntity | null>;

  /** @Query("SELECT * FROM loan_records WHERE loanId = :loanId AND isDeleted = 0 ORDER BY dateTime DESC") */
  findAllByLoanId(loanId: UUID): Effect.Effect<LoanRecordEntity[]>;
}

export const LoanRecordDao: Injectable<LoanRecordDao> = binding<LoanRecordDao>(
  'com.ivy.data.db.dao.read.LoanRecordDao',
  () => RoomDbModule.provideLoanRecordDao,
);

/** Room-generated implementation. */
export class LoanRecordDao_Impl implements LoanRecordDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<LoanRecordEntity[]> {
    return this.db.query('SELECT * FROM loan_records WHERE isDeleted = 0 ORDER BY dateTime DESC', {}, LoanRecordEntity);
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Effect.Effect<LoanRecordEntity[]> {
    return this.db.query(
      'SELECT * FROM loan_records WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
      LoanRecordEntity,
    );
  }

  findById(id: UUID): Effect.Effect<LoanRecordEntity | null> {
    return this.db.queryOne('SELECT * FROM loan_records WHERE id = :id', { id }, LoanRecordEntity);
  }

  findAllByLoanId(loanId: UUID): Effect.Effect<LoanRecordEntity[]> {
    return this.db.query(
      'SELECT * FROM loan_records WHERE loanId = :loanId AND isDeleted = 0 ORDER BY dateTime DESC',
      { loanId },
      LoanRecordEntity,
    );
  }
}
