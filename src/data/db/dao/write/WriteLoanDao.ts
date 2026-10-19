import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { LoanEntity } from '../../entity/LoanEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteLoanDao {
  /** @Upsert */
  save(value: LoanEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly LoanEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM loans WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM loans") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteLoanDao: Injectable<WriteLoanDao> = binding<WriteLoanDao>(
  'com.ivy.data.db.dao.write.WriteLoanDao',
  () => RoomDbModule.provideWriteLoanDao,
);

/** Room-generated implementation. */
export class WriteLoanDao_Impl implements WriteLoanDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: LoanEntity): Effect.Effect<void> {
    return this.db.upsert(LoanEntity, value);
  }

  saveMany(value: readonly LoanEntity[]): Effect.Effect<void> {
    return this.db.upsert(LoanEntity, value);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM loans WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM loans');
  }
}
