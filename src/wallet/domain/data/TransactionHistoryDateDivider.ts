import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { LocalDate } from '@ivy/java/time';

/**
 * @Immutable
 *
 * NOTE(port): `_tag` discriminates `TransactionHistoryItem`s (`is TransactionHistoryDateDivider` ->
 * `item._tag === 'TransactionHistoryDateDivider'`).
 */
export interface TransactionHistoryDateDivider extends TransactionHistoryItem {
  readonly _tag: 'TransactionHistoryDateDivider';
  readonly date: LocalDate;
  readonly income: number;
  readonly expenses: number;
}

export function TransactionHistoryDateDivider(
  p: Omit<TransactionHistoryDateDivider, '_tag'>,
): TransactionHistoryDateDivider {
  return { _tag: 'TransactionHistoryDateDivider', ...p };
}
