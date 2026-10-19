import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { Category } from '@ivy/data/model/Category';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { TransactionsScreen } from '@ivy/navigation/Screens';
import type { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';

export type TransactionsEvent =
  | TransactionsEvent.SetUpcomingExpanded
  | TransactionsEvent.SetOverdueExpanded
  | TransactionsEvent.SetPeriod
  | TransactionsEvent.NextMonth
  | TransactionsEvent.PreviousMonth
  | TransactionsEvent.Delete
  | TransactionsEvent.EditCategory
  | TransactionsEvent.EditAccount
  | TransactionsEvent.PayOrGet
  | TransactionsEvent.SkipTransaction
  | TransactionsEvent.SkipTransactions
  | TransactionsEvent.UpdateAccountDeletionState
  | TransactionsEvent.SetSkipAllModalVisible
  | TransactionsEvent.OnDeleteModal1Visible
  | TransactionsEvent.OnChoosePeriodModalData;

export namespace TransactionsEvent {
  export interface SetUpcomingExpanded {
    readonly _tag: 'SetUpcomingExpanded';
    readonly expanded: boolean;
  }
  export function SetUpcomingExpanded(p: Omit<SetUpcomingExpanded, '_tag'>): SetUpcomingExpanded {
    return { _tag: 'SetUpcomingExpanded', ...p };
  }

  export interface SetOverdueExpanded {
    readonly _tag: 'SetOverdueExpanded';
    readonly expanded: boolean;
  }
  export function SetOverdueExpanded(p: Omit<SetOverdueExpanded, '_tag'>): SetOverdueExpanded {
    return { _tag: 'SetOverdueExpanded', ...p };
  }

  export interface SetPeriod {
    readonly _tag: 'SetPeriod';
    readonly screen: TransactionsScreen;
    readonly period: TimePeriod;
  }
  export function SetPeriod(p: Omit<SetPeriod, '_tag'>): SetPeriod {
    return { _tag: 'SetPeriod', ...p };
  }

  export interface NextMonth {
    readonly _tag: 'NextMonth';
    readonly screen: TransactionsScreen;
  }
  export function NextMonth(p: Omit<NextMonth, '_tag'>): NextMonth {
    return { _tag: 'NextMonth', ...p };
  }

  export interface PreviousMonth {
    readonly _tag: 'PreviousMonth';
    readonly screen: TransactionsScreen;
  }
  export function PreviousMonth(p: Omit<PreviousMonth, '_tag'>): PreviousMonth {
    return { _tag: 'PreviousMonth', ...p };
  }

  export interface Delete {
    readonly _tag: 'Delete';
    readonly screen: TransactionsScreen;
  }
  export function Delete(p: Omit<Delete, '_tag'>): Delete {
    return { _tag: 'Delete', ...p };
  }

  export interface EditCategory {
    readonly _tag: 'EditCategory';
    readonly updatedCategory: Category;
  }
  export function EditCategory(p: Omit<EditCategory, '_tag'>): EditCategory {
    return { _tag: 'EditCategory', ...p };
  }

  export interface EditAccount {
    readonly _tag: 'EditAccount';
    readonly screen: TransactionsScreen;
    readonly account: Account;
    readonly newBalance: number;
  }
  export function EditAccount(p: Omit<EditAccount, '_tag'>): EditAccount {
    return { _tag: 'EditAccount', ...p };
  }

  export interface PayOrGet {
    readonly _tag: 'PayOrGet';
    readonly screen: TransactionsScreen;
    readonly transaction: Transaction;
  }
  export function PayOrGet(p: Omit<PayOrGet, '_tag'>): PayOrGet {
    return { _tag: 'PayOrGet', ...p };
  }

  export interface SkipTransaction {
    readonly _tag: 'SkipTransaction';
    readonly screen: TransactionsScreen;
    readonly transaction: Transaction;
  }
  export function SkipTransaction(p: Omit<SkipTransaction, '_tag'>): SkipTransaction {
    return { _tag: 'SkipTransaction', ...p };
  }

  export interface SkipTransactions {
    readonly _tag: 'SkipTransactions';
    readonly screen: TransactionsScreen;
    readonly transactions: readonly Transaction[];
  }
  export function SkipTransactions(p: Omit<SkipTransactions, '_tag'>): SkipTransactions {
    return { _tag: 'SkipTransactions', ...p };
  }

  export interface UpdateAccountDeletionState {
    readonly _tag: 'UpdateAccountDeletionState';
    readonly confirmationText: string;
  }
  export function UpdateAccountDeletionState(p: Omit<UpdateAccountDeletionState, '_tag'>): UpdateAccountDeletionState {
    return { _tag: 'UpdateAccountDeletionState', ...p };
  }

  export interface SetSkipAllModalVisible {
    readonly _tag: 'SetSkipAllModalVisible';
    readonly visible: boolean;
  }
  export function SetSkipAllModalVisible(p: Omit<SetSkipAllModalVisible, '_tag'>): SetSkipAllModalVisible {
    return { _tag: 'SetSkipAllModalVisible', ...p };
  }

  export interface OnDeleteModal1Visible {
    readonly _tag: 'OnDeleteModal1Visible';
    readonly delete: boolean;
  }
  export function OnDeleteModal1Visible(p: Omit<OnDeleteModal1Visible, '_tag'>): OnDeleteModal1Visible {
    return { _tag: 'OnDeleteModal1Visible', ...p };
  }

  export interface OnChoosePeriodModalData {
    readonly _tag: 'OnChoosePeriodModalData';
    readonly data: ChoosePeriodModalData | null;
  }
  export function OnChoosePeriodModalData(p: Omit<OnChoosePeriodModalData, '_tag'>): OnChoosePeriodModalData {
    return { _tag: 'OnChoosePeriodModalData', ...p };
  }
}
