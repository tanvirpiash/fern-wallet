import type { LoanEntity } from '@ivy/data/db/entity/LoanEntity';
import { LoanType } from '@ivy/data/model/LoanType';
import { Loan } from '@ivy/legacy/datamodel/Loan';

export function toLegacyDomain(self: LoanEntity): Loan {
  return Loan({
    name: self.name,
    amount: self.amount,
    type: self.type,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    accountId: self.accountId,
    note: self.note,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
    dateTime: self.dateTime,
  });
}

export function humanReadableType(self: LoanEntity): string {
  return self.type === LoanType.BORROW ? 'BORROWED' : 'LENT';
}
