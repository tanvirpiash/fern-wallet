import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';
import type { Instant } from '@ivy/java/time';
import { TransactionType } from '@ivy/base/model/TransactionType';

/** @Keep @Serializable @Entity(tableName = "transactions") */
export interface TransactionEntity {
  /** @Serializable(with = KSerializerUUID::class) */
  readonly accountId: UUID;
  readonly type: TransactionType;
  readonly amount: number;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly toAccountId: UUID | null;
  readonly toAmount: number | null;
  readonly title: string | null;
  readonly description: string | null;
  /** @Serializable(with = KSerializerInstant::class) */
  readonly dateTime: Instant | null;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly categoryId: UUID | null;
  /** @Serializable(with = KSerializerInstant::class) */
  readonly dueDate: Instant | null;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly recurringRuleId: UUID | null;
  /** @Serializable(with = KSerializerInstant::class) */
  readonly paidForDateTime: Instant | null;
  readonly attachmentUrl: string | null;
  // This refers to the loan id that is linked with a transaction
  /** @Serializable(with = KSerializerUUID::class) */
  readonly loanId: UUID | null;
  // This refers to the loan record id that is linked with a transaction
  /** @Serializable(with = KSerializerUUID::class) */
  readonly loanRecordId: UUID | null;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const TransactionEntity = entity<TransactionEntity>('transactions', ['id'], {
  accountId: Field.uuid(),
  type: Field.enumOf(TransactionType),
  amount: Field.double(),
  toAccountId: Field.uuid().nullable().default(null),
  toAmount: Field.double().nullable().default(null),
  title: Field.string().nullable().default(null),
  description: Field.string().nullable().default(null),
  dateTime: Field.instant().nullable().default(null),
  categoryId: Field.uuid().nullable().default(null),
  dueDate: Field.instant().nullable().default(null),
  recurringRuleId: Field.uuid().nullable().default(null),
  paidForDateTime: Field.instant().nullable().default(null),
  attachmentUrl: Field.string().nullable().default(null),
  loanId: Field.uuid().nullable().default(null),
  loanRecordId: Field.uuid().nullable().default(null),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
