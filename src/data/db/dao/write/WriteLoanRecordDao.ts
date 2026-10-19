import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { LoanRecordEntity } from '../../entity/LoanRecordEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteLoanRecordDao {
  /** @Upsert */
  save(value: LoanRecordEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly LoanRecordEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM loan_records WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM loan_records") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteLoanRecordDao: Injectable<WriteLoanRecordDao> = binding<WriteLoanRecordDao>(
  'com.ivy.data.db.dao.write.WriteLoanRecordDao',
  () => RoomDbModule.provideWriteLoanRecordDao,
);

/** Room-generated implementation. */
export class WriteLoanRecordDao_Impl implements WriteLoanRecordDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: LoanRecordEntity): Effect.Effect<void> {
    return this.db.upsert(LoanRecordEntity, value);
  }

  saveMany(value: readonly LoanRecordEntity[]): Effect.Effect<void> {
    return this.db.upsert(LoanRecordEntity, value);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM loan_records WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM loan_records');
  }
}
