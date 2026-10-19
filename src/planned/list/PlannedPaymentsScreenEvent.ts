export type PlannedPaymentsScreenEvent =
  | PlannedPaymentsScreenEvent.OnOneTimePaymentsExpanded
  | PlannedPaymentsScreenEvent.OnRecurringPaymentsExpanded;

export namespace PlannedPaymentsScreenEvent {
  export interface OnOneTimePaymentsExpanded {
    readonly _tag: 'OnOneTimePaymentsExpanded';
    readonly isExpanded: boolean;
  }
  export function OnOneTimePaymentsExpanded(p: Omit<OnOneTimePaymentsExpanded, '_tag'>): OnOneTimePaymentsExpanded {
    return { _tag: 'OnOneTimePaymentsExpanded', ...p };
  }

  export interface OnRecurringPaymentsExpanded {
    readonly _tag: 'OnRecurringPaymentsExpanded';
    readonly isExpanded: boolean;
  }
  export function OnRecurringPaymentsExpanded(
    p: Omit<OnRecurringPaymentsExpanded, '_tag'>,
  ): OnRecurringPaymentsExpanded {
    return { _tag: 'OnRecurringPaymentsExpanded', ...p };
  }
}
