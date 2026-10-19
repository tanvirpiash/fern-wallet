import type { Budget } from '@ivy/legacy/datamodel/Budget';
import type { CreateBudgetData } from '@ivy/wallet/domain/deprecated/logic/model/CreateBudgetData';
import type { BudgetModalData } from './BudgetModal';
import type { DisplayBudget } from './model/DisplayBudget';

export type BudgetScreenEvent =
  | BudgetScreenEvent.OnReorder
  | BudgetScreenEvent.OnCreateBudget
  | BudgetScreenEvent.OnEditBudget
  | BudgetScreenEvent.OnDeleteBudget
  | BudgetScreenEvent.OnReorderModalVisible
  | BudgetScreenEvent.OnBudgetModalData;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace BudgetScreenEvent {
  export interface OnReorder {
    readonly _tag: 'OnReorder';
    readonly newOrder: readonly DisplayBudget[];
  }
  export function OnReorder(p: Omit<OnReorder, '_tag'>): OnReorder {
    return { _tag: 'OnReorder', ...p };
  }

  export interface OnCreateBudget {
    readonly _tag: 'OnCreateBudget';
    readonly budgetData: CreateBudgetData;
  }
  export function OnCreateBudget(p: Omit<OnCreateBudget, '_tag'>): OnCreateBudget {
    return { _tag: 'OnCreateBudget', ...p };
  }

  export interface OnEditBudget {
    readonly _tag: 'OnEditBudget';
    readonly budget: Budget;
  }
  export function OnEditBudget(p: Omit<OnEditBudget, '_tag'>): OnEditBudget {
    return { _tag: 'OnEditBudget', ...p };
  }

  export interface OnDeleteBudget {
    readonly _tag: 'OnDeleteBudget';
    readonly budget: Budget;
  }
  export function OnDeleteBudget(p: Omit<OnDeleteBudget, '_tag'>): OnDeleteBudget {
    return { _tag: 'OnDeleteBudget', ...p };
  }

  export interface OnReorderModalVisible {
    readonly _tag: 'OnReorderModalVisible';
    readonly visible: boolean;
  }
  export function OnReorderModalVisible(p: Omit<OnReorderModalVisible, '_tag'>): OnReorderModalVisible {
    return { _tag: 'OnReorderModalVisible', ...p };
  }

  export interface OnBudgetModalData {
    readonly _tag: 'OnBudgetModalData';
    readonly budgetModalData: BudgetModalData | null;
  }
  export function OnBudgetModalData(p: Omit<OnBudgetModalData, '_tag'>): OnBudgetModalData {
    return { _tag: 'OnBudgetModalData', ...p };
  }
}
