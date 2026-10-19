/**
 * @Immutable
 * @deprecated Legacy data model. Will be deleted
 *
 * NOTE(port): implementations carry a `_tag` (their Kotlin class name) so `is Transaction` /
 * `is TransactionHistoryDateDivider` checks become `item._tag === 'Transaction'`.
 */
export interface TransactionHistoryItem {
  readonly _tag: string;
}
