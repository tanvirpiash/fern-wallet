import type { LoanDetailsScreenEvent } from './LoanDetailsScreenEvent';

/** `sealed interface DeleteLoanModalEvent : LoanDetailsScreenEvent` (tags prefixed, see LoanDetailsScreenEvent.ts) */
export type DeleteLoanModalEvent = DeleteLoanModalEvent.OnDeleteLoan | DeleteLoanModalEvent.OnDismissDeleteLoan;

export namespace DeleteLoanModalEvent {
  export interface OnDeleteLoan {
    readonly _tag: 'DeleteLoanModalEvent.OnDeleteLoan';
  }
  export const OnDeleteLoan: OnDeleteLoan = { _tag: 'DeleteLoanModalEvent.OnDeleteLoan' };

  export interface OnDismissDeleteLoan {
    readonly _tag: 'DeleteLoanModalEvent.OnDismissDeleteLoan';
    readonly isDeleteModalVisible: boolean;
  }
  export function OnDismissDeleteLoan(p: Omit<OnDismissDeleteLoan, '_tag'>): OnDismissDeleteLoan {
    return { _tag: 'DeleteLoanModalEvent.OnDismissDeleteLoan', ...p };
  }
}

/** `event is DeleteLoanModalEvent` */
export function isDeleteLoanModalEvent(event: LoanDetailsScreenEvent): event is DeleteLoanModalEvent {
  return event._tag.startsWith('DeleteLoanModalEvent.');
}
