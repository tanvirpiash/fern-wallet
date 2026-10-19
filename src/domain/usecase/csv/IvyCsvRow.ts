import type { Instant } from '@ivy/java/time';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { AccountId } from '@ivy/data/model/Account';
import type { CategoryId } from '@ivy/data/model/Category';
import type { TransactionId } from '@ivy/data/model/Transaction';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { NonNegativeDouble } from '@ivy/data/model/primitive/NonNegativeDouble';
import type { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';

// TODO: Fix Ivy Explicit detekt false-positives
// @SuppressWarnings("DataClassTypedIDs")
export interface IvyCsvRow {
  readonly date: Instant | null;
  readonly title: NotBlankTrimmedString | null;
  readonly category: CategoryId | null;
  readonly account: AccountId;
  readonly amount: NonNegativeDouble;
  readonly currency: AssetCode;
  readonly type: TransactionType;
  readonly transferAmount: PositiveDouble | null;
  readonly transferCurrency: AssetCode | null;
  readonly toAccountId: AccountId | null;
  readonly receiveAmount: PositiveDouble | null;
  readonly receiveCurrency: AssetCode | null;
  readonly description: NotBlankTrimmedString | null;
  readonly dueData: Instant | null;
  readonly id: TransactionId;
}

export function IvyCsvRow(p: IvyCsvRow): IvyCsvRow {
  return p;
}

// companion object
export namespace IvyCsvRow {
  export const Columns: readonly string[] = [
    'Date',
    'Title',
    'Category',
    'Account',
    'Amount',
    'Currency',
    'Type',
    'Transfer Amount',
    'Transfer Currency',
    'To Account',
    'Receive Amount',
    'Receive Currency',
    'Description',
    'Due Date',
    'ID',
  ];
}
