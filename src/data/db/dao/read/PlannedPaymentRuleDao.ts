import * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { PlannedPaymentRuleEntity } from '../../entity/PlannedPaymentRuleEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface PlannedPaymentRuleDao {
  /** @Query("SELECT * FROM planned_payment_rules WHERE isDeleted = 0 ORDER BY amount DESC, startDate ASC") */
  findAll(): Effect.Effect<PlannedPaymentRuleEntity[]>;

  /** @Query("SELECT * FROM planned_payment_rules WHERE isSynced = :synced AND isDeleted = :deleted") */
  findByIsSyncedAndIsDeleted(synced: boolean, deleted?: boolean): Effect.Effect<PlannedPaymentRuleEntity[]>;

  /** @Query("SELECT * FROM planned_payment_rules WHERE isDeleted = 0 AND oneTime = :oneTime ORDER BY amount DESC, startDate ASC") */
  findAllByOneTime(oneTime: boolean): Effect.Effect<PlannedPaymentRuleEntity[]>;

  /** @Query("SELECT * FROM planned_payment_rules WHERE id = :id AND isDeleted = 0") */
  findById(id: UUID): Effect.Effect<PlannedPaymentRuleEntity | null>;

  /** @Query("SELECT COUNT(*) FROM planned_payment_rules WHERE isDeleted = 0 ") */
  countPlannedPayments(): Effect.Effect<number>;
}

export const PlannedPaymentRuleDao: Injectable<PlannedPaymentRuleDao> = binding<PlannedPaymentRuleDao>(
  'com.ivy.data.db.dao.read.PlannedPaymentRuleDao',
  () => RoomDbModule.providePlannedPaymentRuleDao,
);

/** Room-generated implementation. */
export class PlannedPaymentRuleDao_Impl implements PlannedPaymentRuleDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return this.db.query(
      'SELECT * FROM planned_payment_rules WHERE isDeleted = 0 ORDER BY amount DESC, startDate ASC',
      {},
      PlannedPaymentRuleEntity,
    );
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return this.db.query(
      'SELECT * FROM planned_payment_rules WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
      PlannedPaymentRuleEntity,
    );
  }

  findAllByOneTime(oneTime: boolean): Effect.Effect<PlannedPaymentRuleEntity[]> {
    return this.db.query(
      'SELECT * FROM planned_payment_rules WHERE isDeleted = 0 AND oneTime = :oneTime ORDER BY amount DESC, startDate ASC',
      { oneTime },
      PlannedPaymentRuleEntity,
    );
  }

  findById(id: UUID): Effect.Effect<PlannedPaymentRuleEntity | null> {
    return this.db.queryOne(
      'SELECT * FROM planned_payment_rules WHERE id = :id AND isDeleted = 0',
      { id },
      PlannedPaymentRuleEntity,
    );
  }

  countPlannedPayments(): Effect.Effect<number> {
    return this.db
      .queryScalar<number>('SELECT COUNT(*) FROM planned_payment_rules WHERE isDeleted = 0 ')
      .pipe(Effect.map((it) => it ?? 0));
  }
}
