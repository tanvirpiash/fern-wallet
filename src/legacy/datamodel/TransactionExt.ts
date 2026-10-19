import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';

export function toEntity(self: Transaction): TransactionEntity {
  return TransactionEntity.create({
    accountId: self.accountId,
    type: self.type,
    amount: self.amount.toDouble(),
    toAccountId: self.toAccountId,
    toAmount: self.toAmount.toDouble(),
    title: self.title,
    description: self.description,
    dateTime: self.dateTime,
    categoryId: self.categoryId,
    dueDate: self.dueDate,
    recurringRuleId: self.recurringRuleId,
    paidForDateTime: self.paidFor,
    attachmentUrl: self.attachmentUrl,
    loanId: self.loanId,
    loanRecordId: self.loanRecordId,
    id: self.id,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
  });
}
