import type { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import type { AccountId } from './Account';
import type { CategoryId } from './Category';
import type { NotBlankTrimmedString } from './primitive/NotBlankTrimmedString';
import type { Identifiable } from './sync/Identifiable';
import type { UniqueId } from './sync/UniqueId';
import type { TagId } from './Tag';
import type { PositiveValue } from './Value';

export interface TransactionId extends UniqueId {
  readonly value: UUID;
}

export const TransactionId = valueClass<TransactionId, UUID>('TransactionId', 'value');

/** sealed interface Transaction */
export type Transaction = Income | Expense | Transfer;

interface TransactionBase extends Identifiable<TransactionId> {
  readonly id: TransactionId;
  readonly title: NotBlankTrimmedString | null;
  readonly description: NotBlankTrimmedString | null;
  readonly category: CategoryId | null;
  readonly time: Instant;
  readonly settled: boolean;
  readonly metadata: TransactionMetadata;
  // TODO: Get rid of Tags from the core model because of perf. and complexity
  readonly tags: readonly TagId[];
}

export interface Income extends TransactionBase {
  readonly _tag: 'Income';
  readonly value: PositiveValue;
  readonly account: AccountId;
}

export function Income(p: Omit<Income, '_tag'>): Income {
  return { _tag: 'Income', ...p };
}

export interface Expense extends TransactionBase {
  readonly _tag: 'Expense';
  readonly value: PositiveValue;
  readonly account: AccountId;
}

export function Expense(p: Omit<Expense, '_tag'>): Expense {
  return { _tag: 'Expense', ...p };
}

export interface Transfer extends TransactionBase {
  readonly _tag: 'Transfer';
  readonly fromAccount: AccountId;
  readonly fromValue: PositiveValue;
  readonly toAccount: AccountId;
  readonly toValue: PositiveValue;
}

export function Transfer(p: Omit<Transfer, '_tag'>): Transfer {
  return { _tag: 'Transfer', ...p };
}

export interface TransactionMetadata {
  readonly recurringRuleId: UUID | null;
  readonly paidForDateTime: Instant | null;
  // This refers to the loan id that is linked with a transaction
  readonly loanId: UUID | null;
  // This refers to the loan record id that is linked with a transaction
  readonly loanRecordId: UUID | null;
}

export function TransactionMetadata(
  p: Omit<TransactionMetadata, 'loanId'> & { loanId?: UUID | null },
): TransactionMetadata {
  return { loanId: null, ...p };
}

export function getFromValue(self: Transaction): PositiveValue {
  switch (self._tag) {
    case 'Expense':
      return self.value;
    case 'Income':
      return self.value;
    case 'Transfer':
      return self.fromValue;
  }
}

export function getFromAccount(self: Transaction): AccountId {
  switch (self._tag) {
    case 'Expense':
      return self.account;
    case 'Income':
      return self.account;
    case 'Transfer':
      return self.fromAccount;
  }
}

export function getToAccount(self: Transaction): AccountId | null {
  switch (self._tag) {
    case 'Expense':
      return null;
    case 'Income':
      return null;
    case 'Transfer':
      return self.toAccount;
  }
}
