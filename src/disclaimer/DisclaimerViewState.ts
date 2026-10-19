import type { ImmutableList } from '@ivy/kotlin/collections';

export interface DisclaimerViewState {
  readonly checkboxes: ImmutableList<CheckboxViewState>;
  readonly agreeButtonEnabled: boolean;
}

export function DisclaimerViewState(p: DisclaimerViewState): DisclaimerViewState {
  return p;
}

export interface CheckboxViewState {
  readonly text: string;
  readonly checked: boolean;
}

export function CheckboxViewState(p: CheckboxViewState): CheckboxViewState {
  return p;
}

export type DisclaimerViewEvent = DisclaimerViewEvent.OnCheckboxClick | DisclaimerViewEvent.OnAgreeClick;

export namespace DisclaimerViewEvent {
  export interface OnCheckboxClick {
    readonly _tag: 'OnCheckboxClick';
    readonly index: number;
  }

  export function OnCheckboxClick(p: Omit<OnCheckboxClick, '_tag'>): OnCheckboxClick {
    return { _tag: 'OnCheckboxClick', ...p };
  }

  export interface OnAgreeClick {
    readonly _tag: 'OnAgreeClick';
  }

  export const OnAgreeClick: OnAgreeClick = { _tag: 'OnAgreeClick' };
}
