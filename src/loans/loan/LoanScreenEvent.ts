import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateLoanData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanData';
import type { DisplayLoan } from './data/DisplayLoan';
import type { LoanTab } from './LoanTab';

export type LoanScreenEvent =
  | LoanScreenEvent.OnLoanCreate
  | LoanScreenEvent.OnReordered
  | LoanScreenEvent.OnCreateAccount
  | LoanScreenEvent.OnReOrderModalShow
  | LoanScreenEvent.OnTabChanged
  | LoanScreenEvent.OnAddLoan
  | LoanScreenEvent.OnLoanModalDismiss
  | LoanScreenEvent.OnChangeDate
  | LoanScreenEvent.OnChangeTime
  | LoanScreenEvent.OnTogglePaidOffLoanVisibility;

export namespace LoanScreenEvent {
  export interface OnLoanCreate {
    readonly _tag: 'OnLoanCreate';
    readonly createLoanData: CreateLoanData;
  }
  export function OnLoanCreate(p: Omit<OnLoanCreate, '_tag'>): OnLoanCreate {
    return { _tag: 'OnLoanCreate', ...p };
  }

  export interface OnReordered {
    readonly _tag: 'OnReordered';
    readonly reorderedList: readonly DisplayLoan[];
  }
  export function OnReordered(p: Omit<OnReordered, '_tag'>): OnReordered {
    return { _tag: 'OnReordered', ...p };
  }

  export interface OnCreateAccount {
    readonly _tag: 'OnCreateAccount';
    readonly accountData: CreateAccountData;
  }
  export function OnCreateAccount(p: Omit<OnCreateAccount, '_tag'>): OnCreateAccount {
    return { _tag: 'OnCreateAccount', ...p };
  }

  export interface OnReOrderModalShow {
    readonly _tag: 'OnReOrderModalShow';
    readonly show: boolean;
  }
  export function OnReOrderModalShow(p: Omit<OnReOrderModalShow, '_tag'>): OnReOrderModalShow {
    return { _tag: 'OnReOrderModalShow', ...p };
  }

  export interface OnTabChanged {
    readonly _tag: 'OnTabChanged';
    readonly tab: LoanTab;
  }
  export function OnTabChanged(p: Omit<OnTabChanged, '_tag'>): OnTabChanged {
    return { _tag: 'OnTabChanged', ...p };
  }

  export interface OnAddLoan {
    readonly _tag: 'OnAddLoan';
  }
  export const OnAddLoan: OnAddLoan = { _tag: 'OnAddLoan' };

  export interface OnLoanModalDismiss {
    readonly _tag: 'OnLoanModalDismiss';
  }
  export const OnLoanModalDismiss: OnLoanModalDismiss = { _tag: 'OnLoanModalDismiss' };

  export interface OnChangeDate {
    readonly _tag: 'OnChangeDate';
  }
  export const OnChangeDate: OnChangeDate = { _tag: 'OnChangeDate' };

  export interface OnChangeTime {
    readonly _tag: 'OnChangeTime';
  }
  export const OnChangeTime: OnChangeTime = { _tag: 'OnChangeTime' };

  /** Toggles paid off loans visibility */
  export interface OnTogglePaidOffLoanVisibility {
    readonly _tag: 'OnTogglePaidOffLoanVisibility';
  }
  /** Toggles paid off loans visibility */
  export const OnTogglePaidOffLoanVisibility: OnTogglePaidOffLoanVisibility = { _tag: 'OnTogglePaidOffLoanVisibility' };
}
