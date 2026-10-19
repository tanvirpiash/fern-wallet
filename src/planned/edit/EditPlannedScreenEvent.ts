import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { LocalDateTime } from '@ivy/java/time';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { RecurringRuleModalData } from '@ivy/wallet/ui/theme/modal/RecurringRuleModal';
import type { AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';

export type EditPlannedScreenEvent =
  | EditPlannedScreenEvent.OnRuleChanged
  | EditPlannedScreenEvent.OnAmountChanged
  | EditPlannedScreenEvent.OnTitleChanged
  | EditPlannedScreenEvent.OnDescriptionChanged
  | EditPlannedScreenEvent.OnCategoryChanged
  | EditPlannedScreenEvent.OnAccountChanged
  | EditPlannedScreenEvent.OnSetTransactionType
  | EditPlannedScreenEvent.OnSave
  | EditPlannedScreenEvent.OnDelete
  | EditPlannedScreenEvent.OnEditCategory
  | EditPlannedScreenEvent.OnCreateCategory
  | EditPlannedScreenEvent.OnCreateAccount
  | EditPlannedScreenEvent.OnCategoryModalVisible
  | EditPlannedScreenEvent.OnDescriptionModalVisible
  | EditPlannedScreenEvent.OnDeleteTransactionModalVisible
  | EditPlannedScreenEvent.OnAmountModalVisible
  | EditPlannedScreenEvent.OnTransactionTypeModalVisible
  | EditPlannedScreenEvent.OnCategoryModalDataChanged
  | EditPlannedScreenEvent.OnRecurringRuleModalDataChanged
  | EditPlannedScreenEvent.OnAccountModalDataChanged;

export namespace EditPlannedScreenEvent {
  export interface OnRuleChanged {
    readonly _tag: 'OnRuleChanged';
    readonly startDate: LocalDateTime;
    readonly oneTime: boolean;
    readonly intervalN: number | null;
    readonly intervalType: IntervalType | null;
  }
  export function OnRuleChanged(p: Omit<OnRuleChanged, '_tag'>): OnRuleChanged {
    return { _tag: 'OnRuleChanged', ...p };
  }

  export interface OnAmountChanged {
    readonly _tag: 'OnAmountChanged';
    readonly newAmount: number;
  }
  export function OnAmountChanged(p: Omit<OnAmountChanged, '_tag'>): OnAmountChanged {
    return { _tag: 'OnAmountChanged', ...p };
  }

  export interface OnTitleChanged {
    readonly _tag: 'OnTitleChanged';
    readonly newTitle: string | null;
  }
  export function OnTitleChanged(p: Omit<OnTitleChanged, '_tag'>): OnTitleChanged {
    return { _tag: 'OnTitleChanged', ...p };
  }

  export interface OnDescriptionChanged {
    readonly _tag: 'OnDescriptionChanged';
    readonly newDescription: string | null;
  }
  export function OnDescriptionChanged(p: Omit<OnDescriptionChanged, '_tag'>): OnDescriptionChanged {
    return { _tag: 'OnDescriptionChanged', ...p };
  }

  export interface OnCategoryChanged {
    readonly _tag: 'OnCategoryChanged';
    readonly newCategory: Category | null;
  }
  export function OnCategoryChanged(p: Omit<OnCategoryChanged, '_tag'>): OnCategoryChanged {
    return { _tag: 'OnCategoryChanged', ...p };
  }

  export interface OnAccountChanged {
    readonly _tag: 'OnAccountChanged';
    readonly newAccount: Account;
  }
  export function OnAccountChanged(p: Omit<OnAccountChanged, '_tag'>): OnAccountChanged {
    return { _tag: 'OnAccountChanged', ...p };
  }

  export interface OnSetTransactionType {
    readonly _tag: 'OnSetTransactionType';
    readonly newTransactionType: TransactionType;
  }
  export function OnSetTransactionType(p: Omit<OnSetTransactionType, '_tag'>): OnSetTransactionType {
    return { _tag: 'OnSetTransactionType', ...p };
  }

  export interface OnSave {
    readonly _tag: 'OnSave';
    readonly closeScreen: boolean;
  }
  export function OnSave(p: { closeScreen?: boolean } = {}): OnSave {
    return { _tag: 'OnSave', closeScreen: true, ...p };
  }

  export interface OnDelete {
    readonly _tag: 'OnDelete';
  }
  export const OnDelete: OnDelete = { _tag: 'OnDelete' };

  export interface OnEditCategory {
    readonly _tag: 'OnEditCategory';
    readonly updatedCategory: Category;
  }
  export function OnEditCategory(p: Omit<OnEditCategory, '_tag'>): OnEditCategory {
    return { _tag: 'OnEditCategory', ...p };
  }

  export interface OnCreateCategory {
    readonly _tag: 'OnCreateCategory';
    readonly data: CreateCategoryData;
  }
  export function OnCreateCategory(p: Omit<OnCreateCategory, '_tag'>): OnCreateCategory {
    return { _tag: 'OnCreateCategory', ...p };
  }

  export interface OnCreateAccount {
    readonly _tag: 'OnCreateAccount';
    readonly data: CreateAccountData;
  }
  export function OnCreateAccount(p: Omit<OnCreateAccount, '_tag'>): OnCreateAccount {
    return { _tag: 'OnCreateAccount', ...p };
  }

  export interface OnCategoryModalVisible {
    readonly _tag: 'OnCategoryModalVisible';
    readonly visible: boolean;
  }
  export function OnCategoryModalVisible(p: Omit<OnCategoryModalVisible, '_tag'>): OnCategoryModalVisible {
    return { _tag: 'OnCategoryModalVisible', ...p };
  }

  export interface OnDescriptionModalVisible {
    readonly _tag: 'OnDescriptionModalVisible';
    readonly visible: boolean;
  }
  export function OnDescriptionModalVisible(p: Omit<OnDescriptionModalVisible, '_tag'>): OnDescriptionModalVisible {
    return { _tag: 'OnDescriptionModalVisible', ...p };
  }

  export interface OnDeleteTransactionModalVisible {
    readonly _tag: 'OnDeleteTransactionModalVisible';
    readonly visible: boolean;
  }
  export function OnDeleteTransactionModalVisible(
    p: Omit<OnDeleteTransactionModalVisible, '_tag'>,
  ): OnDeleteTransactionModalVisible {
    return { _tag: 'OnDeleteTransactionModalVisible', ...p };
  }

  export interface OnAmountModalVisible {
    readonly _tag: 'OnAmountModalVisible';
    readonly visible: boolean;
  }
  export function OnAmountModalVisible(p: Omit<OnAmountModalVisible, '_tag'>): OnAmountModalVisible {
    return { _tag: 'OnAmountModalVisible', ...p };
  }

  export interface OnTransactionTypeModalVisible {
    readonly _tag: 'OnTransactionTypeModalVisible';
    readonly visible: boolean;
  }
  export function OnTransactionTypeModalVisible(
    p: Omit<OnTransactionTypeModalVisible, '_tag'>,
  ): OnTransactionTypeModalVisible {
    return { _tag: 'OnTransactionTypeModalVisible', ...p };
  }

  export interface OnCategoryModalDataChanged {
    readonly _tag: 'OnCategoryModalDataChanged';
    readonly categoryModalData: CategoryModalData | null;
  }
  export function OnCategoryModalDataChanged(p: Omit<OnCategoryModalDataChanged, '_tag'>): OnCategoryModalDataChanged {
    return { _tag: 'OnCategoryModalDataChanged', ...p };
  }

  export interface OnRecurringRuleModalDataChanged {
    readonly _tag: 'OnRecurringRuleModalDataChanged';
    readonly recurringRuleModalData: RecurringRuleModalData | null;
  }
  export function OnRecurringRuleModalDataChanged(
    p: Omit<OnRecurringRuleModalDataChanged, '_tag'>,
  ): OnRecurringRuleModalDataChanged {
    return { _tag: 'OnRecurringRuleModalDataChanged', ...p };
  }

  export interface OnAccountModalDataChanged {
    readonly _tag: 'OnAccountModalDataChanged';
    readonly accountModalData: AccountModalData | null;
  }
  export function OnAccountModalDataChanged(p: Omit<OnAccountModalDataChanged, '_tag'>): OnAccountModalDataChanged {
    return { _tag: 'OnAccountModalDataChanged', ...p };
  }
}
