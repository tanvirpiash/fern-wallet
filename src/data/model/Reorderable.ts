/**
 * Indicates that the item can be reordered by the user.
 * For the reordering to happen efficiently the item must have an [orderNum].
 */
export interface Reorderable {
  readonly orderNum: number;
}
