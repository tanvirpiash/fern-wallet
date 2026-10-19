import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { DeleteLoanModalEvent } from './DeleteLoanModalEvent';
import type { LoanModalEvent } from './LoanModalEvent';
import type { LoanRecordModalEvent } from './LoanRecordModalEvent';

/**
 * NOTE(port): `DeleteLoanModalEvent`, `LoanModalEvent` and `LoanRecordModalEvent` are sealed sub-interfaces of
 * `LoanDetailsScreenEvent`, so their variants are part of this union. Variant names collide between the
 * hierarchies (`OnChangeDate`, `OnChangeTime`), so every `_tag` is prefixed with its declaring interface
 * (`'LoanModalEvent.OnChangeDate'`). `is LoanModalEvent` → `isLoanModalEvent(e)` (in each sub-interface file).
 */
export type LoanDetailsScreenEvent =
  | LoanDetailsScreenEvent.OnEditLoanClick
  | LoanDetailsScreenEvent.OnAmountClick
  | LoanDetailsScreenEvent.OnAddRecord
  | LoanDetailsScreenEvent.OnCreateAccount
  | DeleteLoanModalEvent
  | LoanModalEvent
  | LoanRecordModalEvent;

export namespace LoanDetailsScreenEvent {
  export interface OnEditLoanClick {
    readonly _tag: 'LoanDetailsScreenEvent.OnEditLoanClick';
  }
  export const OnEditLoanClick: OnEditLoanClick = { _tag: 'LoanDetailsScreenEvent.OnEditLoanClick' };

  export interface OnAmountClick {
    readonly _tag: 'LoanDetailsScreenEvent.OnAmountClick';
  }
  export const OnAmountClick: OnAmountClick = { _tag: 'LoanDetailsScreenEvent.OnAmountClick' };

  export interface OnAddRecord {
    readonly _tag: 'LoanDetailsScreenEvent.OnAddRecord';
  }
  export const OnAddRecord: OnAddRecord = { _tag: 'LoanDetailsScreenEvent.OnAddRecord' };

  export interface OnCreateAccount {
    readonly _tag: 'LoanDetailsScreenEvent.OnCreateAccount';
    readonly data: CreateAccountData;
  }
  export function OnCreateAccount(p: Omit<OnCreateAccount, '_tag'>): OnCreateAccount {
    return { _tag: 'LoanDetailsScreenEvent.OnCreateAccount', ...p };
  }
}
