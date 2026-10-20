import type { BigDecimal } from '@ivy/java/math';
import type { Instant, LocalDate, LocalTime } from '@ivy/java/time';
import { persistentListOf, type ImmutableList } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';
import type { TransactionType } from '@ivy/features/transactions/data/transactions';
import type { LegacyTag } from './LegacyTag';
import type { TransactionHistoryItem } from './TransactionHistoryItem';

export type LegacyTransaction = Transaction;
export const LegacyTransaction = Transaction;

/**
 * @Immutable
 * @deprecated Legacy data model. Will be deleted
 */
export interface Transaction extends TransactionHistoryItem {
  /** NOTE(port): discriminator for `is Transaction` among `TransactionHistoryItem`s */
  readonly _tag: 'Transaction';
  // TODO: Remove default values & introduce Transaction#dummy() method
  readonly accountId: UUID;
  readonly type: TransactionType;
  readonly amount: BigDecimal;
  readonly toAccountId: UUID | null;
  readonly toAmount: BigDecimal;
  readonly title: string | null;
  readonly description: string | null;
  readonly dateTime: Instant | null;
  readonly categoryId: UUID | null;
  readonly dueDate: Instant | null;
  readonly date: LocalDate | null;
  readonly time: LocalTime | null;
  readonly recurringRuleId: UUID | null;

  /** to store the date for which the payment was made. */
  readonly paidFor: Instant | null;

  readonly attachmentUrl: string | null;

  // This refers to the loan id that is linked with a transaction
  readonly loanId: UUID | null;

  // This refers to the loan record id that is linked with a transaction
  readonly loanRecordId: UUID | null;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly tags: ImmutableList<LegacyTag>;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Transaction(
  p: Pick<Transaction, 'accountId' | 'type' | 'amount'> &
    Partial<Omit<Transaction, '_tag' | 'accountId' | 'type' | 'amount'>>,
): Transaction {
  return {
    _tag: 'Transaction',
    toAccountId: null,
    toAmount: p.amount,
    title: null,
    description: null,
    dateTime: null,
    categoryId: null,
    dueDate: null,
    date: null,
    time: null,
    recurringRuleId: null,
    paidFor: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    tags: persistentListOf(),
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}
