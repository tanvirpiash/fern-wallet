import { TransactionType } from '@ivy/base/model/TransactionType';
import { toBigDecimal, type BigDecimal } from '@ivy/java/math';
import { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '../../model/Transaction';

export function getValue(self: Transaction): BigDecimal {
  switch (self._tag) {
    case 'Expense':
      return toBigDecimal(self.value.amount.value);
    case 'Income':
      return toBigDecimal(self.value.amount.value);
    case 'Transfer':
      return toBigDecimal(self.fromValue.amount.value);
  }
}

export function getAccountId(self: Transaction): UUID {
  switch (self._tag) {
    case 'Expense':
      return self.account.value;
    case 'Income':
      return self.account.value;
    case 'Transfer':
      return self.fromAccount.value;
  }
}

export function getTransactionType(self: Transaction): TransactionType {
  switch (self._tag) {
    case 'Expense':
      return TransactionType.EXPENSE;
    case 'Income':
      return TransactionType.INCOME;
    case 'Transfer':
      return TransactionType.TRANSFER;
  }
}

export function settleNow(self: Transaction): Transaction {
  const timeNow = Instant.now();
  switch (self._tag) {
    case 'Income':
      return { ...self, settled: true, time: timeNow };

    case 'Expense':
      return { ...self, settled: true, time: timeNow };

    case 'Transfer':
      return { ...self, settled: true, time: timeNow };
  }
}
