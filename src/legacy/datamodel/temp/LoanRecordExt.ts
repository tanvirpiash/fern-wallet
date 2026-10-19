import type { LoanRecordEntity } from '@ivy/data/db/entity/LoanRecordEntity';
import { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';

export function toLegacyDomain(self: LoanRecordEntity): LoanRecord {
  return LoanRecord({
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
