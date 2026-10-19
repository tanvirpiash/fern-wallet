import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';
import type { LocalDateTime } from '@ivy/java/time';
import { LoanType } from '@ivy/data/model/LoanType';

/** @Keep @Serializable @Entity(tableName = "loans") */
export interface LoanEntity {
  readonly name: string;
  readonly amount: number;
  readonly type: LoanType;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly accountId: UUID | null;
  readonly note: string | null;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @Serializable(with = KSerializerLocalDateTime::class) */
  readonly dateTime: LocalDateTime | null;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const LoanEntity = entity<LoanEntity>('loans', ['id'], {
  name: Field.string(),
  amount: Field.double(),
  type: Field.enumOf(LoanType),
  color: Field.int().default(0),
  icon: Field.string().nullable().default(null),
  orderNum: Field.double().default(0.0),
  accountId: Field.uuid().nullable().default(null),
  note: Field.string().nullable().default(null),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  dateTime: Field.localDateTime().nullable().default(null),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
