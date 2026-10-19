import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { TransactionEntity } from '../../entity/TransactionEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteTransactionDao {
  /** @Upsert */
  save(value: TransactionEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly TransactionEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL") */
  deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM transactions WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM transactions WHERE accountId = :accountId") */
  deleteAllByAccountId(accountId: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM transactions") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteTransactionDao: Injectable<WriteTransactionDao> = binding<WriteTransactionDao>(
  'com.ivy.data.db.dao.write.WriteTransactionDao',
  () => RoomDbModule.provideWriteTransactionDao,
);

/** Room-generated implementation. */
export class WriteTransactionDao_Impl implements WriteTransactionDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: TransactionEntity): Effect.Effect<void> {
    return this.db.upsert(TransactionEntity, value);
  }

  saveMany(value: readonly TransactionEntity[]): Effect.Effect<void> {
    return this.db.upsert(TransactionEntity, value);
  }

  deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM transactions WHERE recurringRuleId = :recurringRuleId AND dateTime IS NULL', {
      recurringRuleId,
    });
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM transactions WHERE id = :id', { id });
  }

  deleteAllByAccountId(accountId: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM transactions WHERE accountId = :accountId', { accountId });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM transactions');
  }
}
