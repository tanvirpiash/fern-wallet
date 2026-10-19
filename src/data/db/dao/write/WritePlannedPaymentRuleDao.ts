import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { PlannedPaymentRuleEntity } from '../../entity/PlannedPaymentRuleEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WritePlannedPaymentRuleDao {
  /** @Upsert */
  save(value: PlannedPaymentRuleEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly PlannedPaymentRuleEntity[]): Effect.Effect<void>;

  /** @Query("UPDATE planned_payment_rules SET isDeleted = 1, isSynced = 0 WHERE accountId = :accountId") */
  deletedByAccountId(accountId: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM planned_payment_rules WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM planned_payment_rules") */
  deleteAll(): Effect.Effect<void>;
}

export const WritePlannedPaymentRuleDao: Injectable<WritePlannedPaymentRuleDao> = binding<WritePlannedPaymentRuleDao>(
  'com.ivy.data.db.dao.write.WritePlannedPaymentRuleDao',
  () => RoomDbModule.provideWritePlannedPaymentRuleDao,
);

/** Room-generated implementation. */
export class WritePlannedPaymentRuleDao_Impl implements WritePlannedPaymentRuleDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: PlannedPaymentRuleEntity): Effect.Effect<void> {
    return this.db.upsert(PlannedPaymentRuleEntity, value);
  }

  saveMany(value: readonly PlannedPaymentRuleEntity[]): Effect.Effect<void> {
    return this.db.upsert(PlannedPaymentRuleEntity, value);
  }

  deletedByAccountId(accountId: UUID): Effect.Effect<void> {
    return this.db.execute(
      'UPDATE planned_payment_rules SET isDeleted = 1, isSynced = 0 WHERE accountId = :accountId',
      { accountId },
    );
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM planned_payment_rules WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM planned_payment_rules');
  }
}
