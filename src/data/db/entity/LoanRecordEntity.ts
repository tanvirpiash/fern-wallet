import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';
import type { Instant } from '@ivy/java/time';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';

/** @Keep @Serializable @Entity(tableName = "loan_records") */
export interface LoanRecordEntity {
  /** @Serializable(with = KSerializerUUID::class) */
  readonly loanId: UUID;
  readonly amount: number;
  readonly note: string | null;
  /** @Serializable(with = KSerializerInstant::class) */
  readonly dateTime: Instant;
  readonly interest: boolean;
  /** @Serializable(with = KSerializerUUID::class) */
  readonly accountId: UUID | null;
  // This is used store the converted amount for currencies which are different from the loan account currency
  readonly convertedAmount: number | null;
  // In order to keep backups valid, loanRecordType is by default DECREASE.
  // This is because before issue 2740 all records were of this type implicitly.
  readonly loanRecordType: LoanRecordType;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const LoanRecordEntity = entity<LoanRecordEntity>('loan_records', ['id'], {
  loanId: Field.uuid(),
  amount: Field.double(),
  note: Field.string().nullable().default(null),
  dateTime: Field.instant(),
  interest: Field.boolean().default(false),
  accountId: Field.uuid().nullable().default(null),
  convertedAmount: Field.double().nullable().default(null),
  loanRecordType: Field.enumOf(LoanRecordType).default(LoanRecordType.DECREASE),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
