import type { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { LoanRecordEntity } from '@ivy/data/db/entity/LoanRecordEntity';
import type { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface LoanRecord {
  readonly loanId: UUID;
  readonly amount: number;
  readonly note: string | null;
  readonly dateTime: Instant;
  readonly interest: boolean;
  readonly accountId: UUID | null;
  // This is used store the converted amount for currencies which are different from the loan account currency
  readonly convertedAmount: number | null;
  readonly loanRecordType: LoanRecordType;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function LoanRecord(
  p: Pick<LoanRecord, 'loanId' | 'amount' | 'dateTime' | 'loanRecordType'> &
    Partial<Omit<LoanRecord, 'loanId' | 'amount' | 'dateTime' | 'loanRecordType'>>,
): LoanRecord {
  return {
    note: null,
    interest: false,
    accountId: null,
    convertedAmount: null,
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: LoanRecord): LoanRecordEntity {
  return LoanRecordEntity.create({
    loanId: self.loanId,
    amount: self.amount,
    note: self.note,
    dateTime: self.dateTime,
    interest: self.interest,
    accountId: self.accountId,
    convertedAmount: self.convertedAmount,
    loanRecordType: self.loanRecordType,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}
