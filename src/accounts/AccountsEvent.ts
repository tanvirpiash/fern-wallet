import type { AccountData } from '@ivy/legacy/data/model/AccountData';

export type AccountsEvent = AccountsEvent.OnReorder | AccountsEvent.OnReorderModalVisible;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace AccountsEvent {
  export interface OnReorder {
    readonly _tag: 'OnReorder';
    readonly reorderedList: readonly AccountData[];
  }
  export function OnReorder(p: Omit<OnReorder, '_tag'>): OnReorder {
    return { _tag: 'OnReorder', ...p };
  }

  export interface OnReorderModalVisible {
    readonly _tag: 'OnReorderModalVisible';
    readonly reorderVisible: boolean;
  }
  export function OnReorderModalVisible(p: Omit<OnReorderModalVisible, '_tag'>): OnReorderModalVisible {
    return { _tag: 'OnReorderModalVisible', ...p };
  }
}
