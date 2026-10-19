import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';
import type { Instant } from '@ivy/java/time';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { IntervalType } from '@ivy/data/model/IntervalType';

/** @Keep @Serializable @Entity(tableName = "planned_payment_rules") */
export interface PlannedPaymentRuleEntity {
  /** @Serializable(with = KSerializerInstant::class) */
  readonly startDate: Instant | null;
  readonly intervalN: number | null;
  readonly intervalType: IntervalType | null;
  readonly oneTime: boolean;
  readonly type: TransactionType;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly accountId: UUID;
  readonly amount: number;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly categoryId: UUID | null;
  readonly title: string | null;
  readonly description: string | null;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const PlannedPaymentRuleEntity = entity<PlannedPaymentRuleEntity>('planned_payment_rules', ['id'], {
  startDate: Field.instant().nullable(),
  intervalN: Field.int().nullable(),
  intervalType: Field.enumOf(IntervalType).nullable(),
  oneTime: Field.boolean(),
  type: Field.enumOf(TransactionType),
  accountId: Field.uuid(),
  amount: Field.double().default(0.0),
  categoryId: Field.uuid().nullable().default(null),
  title: Field.string().nullable().default(null),
  description: Field.string().nullable().default(null),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
