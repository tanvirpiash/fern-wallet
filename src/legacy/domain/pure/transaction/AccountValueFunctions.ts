import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction, Transfer } from '@ivy/data/model/Transaction';
import { getAccountId, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';

export const AccountValueFunctions = {
  balance(
    transaction: Transaction,
    accountId: UUID,
  ): BigDecimal {
    switch (transaction._tag) {
      case 'Transfer':
        return handleTransfer(transaction, accountId);
      case 'Expense':
        return getValue(transaction).negate();
      case 'Income':
        return getValue(transaction);
    }
  },

  income(
    transaction: Transaction,
    accountId: UUID,
  ): BigDecimal {
    if (getAccountId(transaction) === accountId && transaction._tag === 'Income') {
      return getValue(transaction);
    } else {
      return BigDecimal.ZERO;
    }
  },

  transferIncome(
    transaction: Transaction,
    accountId: UUID,
  ): BigDecimal {
    if (transaction._tag === 'Transfer' && transaction.toAccount.value === accountId) {
      return toBigDecimal(transaction.toValue.amount.value);
    } else {
      return BigDecimal.ZERO;
    }
  },

  expense(
    transaction: Transaction,
    accountId: UUID,
  ): BigDecimal {
    if (getAccountId(transaction) === accountId && transaction._tag === 'Expense') {
      return getValue(transaction);
    } else {
      return BigDecimal.ZERO;
    }
  },

  transferExpense(
    transaction: Transaction,
    accountId: UUID,
  ): BigDecimal {
    if (getAccountId(transaction) === accountId && transaction._tag === 'Transfer') {
      return getValue(transaction);
    } else {
      return BigDecimal.ZERO;
    }
  },
};

/**
 * `private fun Transfer.handleTransfer(accountId: UUID): BigDecimal` (member of `object AccountValueFunctions`).
 * NOTE(port): module-private so `AccountValueFunctions::balance` can be passed around unbound.
 */
function handleTransfer(self: Transfer, accountId: UUID): BigDecimal {
  if (getAccountId(self) === accountId) {
    if (self.toAccount.value !== accountId) {
      // transfer to another account
      return getValue(self).negate();
    } else {
      // transfer to self
      return toBigDecimal(self.toValue.amount.value).minus(getValue(self));
    }
  } else {
    // potential transfer to account?
    if ((self.toAccount.value === accountId ? self.toAccount.value : null) == null) return BigDecimal.ZERO;
    return toBigDecimal(self.toValue.amount.value);
  }
}
