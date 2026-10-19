import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanDetailsScreenEvent } from './LoanDetailsScreenEvent';

/** `sealed interface LoanModalEvent : LoanDetailsScreenEvent` (tags prefixed, see LoanDetailsScreenEvent.ts) */
export type LoanModalEvent =
  | LoanModalEvent.OnDismissLoanModal
  | LoanModalEvent.OnEditLoanModal
  | LoanModalEvent.PerformCalculation
  | LoanModalEvent.OnChangeDate
  | LoanModalEvent.OnChangeTime;

export namespace LoanModalEvent {
  export interface OnDismissLoanModal {
    readonly _tag: 'LoanModalEvent.OnDismissLoanModal';
  }
  export const OnDismissLoanModal: OnDismissLoanModal = { _tag: 'LoanModalEvent.OnDismissLoanModal' };

  export interface OnEditLoanModal {
    readonly _tag: 'LoanModalEvent.OnEditLoanModal';
    readonly loan: Loan;
    readonly createLoanTransaction: boolean;
  }
  export function OnEditLoanModal(p: Omit<OnEditLoanModal, '_tag'>): OnEditLoanModal {
    return { _tag: 'LoanModalEvent.OnEditLoanModal', ...p };
  }

  export interface PerformCalculation {
    readonly _tag: 'LoanModalEvent.PerformCalculation';
  }
  export const PerformCalculation: PerformCalculation = { _tag: 'LoanModalEvent.PerformCalculation' };

  export interface OnChangeDate {
    readonly _tag: 'LoanModalEvent.OnChangeDate';
  }
  export const OnChangeDate: OnChangeDate = { _tag: 'LoanModalEvent.OnChangeDate' };

  export interface OnChangeTime {
    readonly _tag: 'LoanModalEvent.OnChangeTime';
  }
  export const OnChangeTime: OnChangeTime = { _tag: 'LoanModalEvent.OnChangeTime' };
}

/** `event is LoanModalEvent` */
export function isLoanModalEvent(event: LoanDetailsScreenEvent): event is LoanModalEvent {
  return event._tag.startsWith('LoanModalEvent.');
}
