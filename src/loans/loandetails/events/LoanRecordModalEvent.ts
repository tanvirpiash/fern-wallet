import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import type { DisplayLoanRecord } from '@ivy/loans/loan/data/DisplayLoanRecord';
import type { CreateLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanRecordData';
import type { EditLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/EditLoanRecordData';
import type { LoanDetailsScreenEvent } from './LoanDetailsScreenEvent';

/** `sealed interface LoanRecordModalEvent : LoanDetailsScreenEvent` (tags prefixed, see LoanDetailsScreenEvent.ts) */
export type LoanRecordModalEvent =
  | LoanRecordModalEvent.OnClickLoanRecord
  | LoanRecordModalEvent.OnCreateLoanRecord
  | LoanRecordModalEvent.OnDeleteLoanRecord
  | LoanRecordModalEvent.OnEditLoanRecord
  | LoanRecordModalEvent.OnDismissLoanRecord
  | LoanRecordModalEvent.OnChangeDate
  | LoanRecordModalEvent.OnChangeTime;

export namespace LoanRecordModalEvent {
  export interface OnClickLoanRecord {
    readonly _tag: 'LoanRecordModalEvent.OnClickLoanRecord';
    readonly displayLoanRecord: DisplayLoanRecord;
  }
  export function OnClickLoanRecord(p: Omit<OnClickLoanRecord, '_tag'>): OnClickLoanRecord {
    return { _tag: 'LoanRecordModalEvent.OnClickLoanRecord', ...p };
  }

  export interface OnCreateLoanRecord {
    readonly _tag: 'LoanRecordModalEvent.OnCreateLoanRecord';
    readonly loanRecordData: CreateLoanRecordData;
  }
  export function OnCreateLoanRecord(p: Omit<OnCreateLoanRecord, '_tag'>): OnCreateLoanRecord {
    return { _tag: 'LoanRecordModalEvent.OnCreateLoanRecord', ...p };
  }

  export interface OnDeleteLoanRecord {
    readonly _tag: 'LoanRecordModalEvent.OnDeleteLoanRecord';
    readonly loanRecord: LoanRecord;
  }
  export function OnDeleteLoanRecord(p: Omit<OnDeleteLoanRecord, '_tag'>): OnDeleteLoanRecord {
    return { _tag: 'LoanRecordModalEvent.OnDeleteLoanRecord', ...p };
  }

  export interface OnEditLoanRecord {
    readonly _tag: 'LoanRecordModalEvent.OnEditLoanRecord';
    readonly loanRecordData: EditLoanRecordData;
  }
  export function OnEditLoanRecord(p: Omit<OnEditLoanRecord, '_tag'>): OnEditLoanRecord {
    return { _tag: 'LoanRecordModalEvent.OnEditLoanRecord', ...p };
  }

  export interface OnDismissLoanRecord {
    readonly _tag: 'LoanRecordModalEvent.OnDismissLoanRecord';
  }
  export const OnDismissLoanRecord: OnDismissLoanRecord = { _tag: 'LoanRecordModalEvent.OnDismissLoanRecord' };

  export interface OnChangeDate {
    readonly _tag: 'LoanRecordModalEvent.OnChangeDate';
  }
  export const OnChangeDate: OnChangeDate = { _tag: 'LoanRecordModalEvent.OnChangeDate' };

  export interface OnChangeTime {
    readonly _tag: 'LoanRecordModalEvent.OnChangeTime';
  }
  export const OnChangeTime: OnChangeTime = { _tag: 'LoanRecordModalEvent.OnChangeTime' };
}

/** `event is LoanRecordModalEvent` */
export function isLoanRecordModalEvent(event: LoanDetailsScreenEvent): event is LoanRecordModalEvent {
  return event._tag.startsWith('LoanRecordModalEvent.');
}
