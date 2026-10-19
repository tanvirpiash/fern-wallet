import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';

export type BalanceEvent = BalanceEvent.OnSetPeriod | BalanceEvent.OnPreviousMonth | BalanceEvent.OnNextMonth;

export namespace BalanceEvent {
  export interface OnSetPeriod {
    readonly _tag: 'OnSetPeriod';
    readonly timePeriod: TimePeriod;
  }
  export function OnSetPeriod(p: Omit<OnSetPeriod, '_tag'>): OnSetPeriod {
    return { _tag: 'OnSetPeriod', ...p };
  }

  export interface OnPreviousMonth {
    readonly _tag: 'OnPreviousMonth';
  }
  export const OnPreviousMonth: OnPreviousMonth = { _tag: 'OnPreviousMonth' };

  export interface OnNextMonth {
    readonly _tag: 'OnNextMonth';
  }
  export const OnNextMonth: OnNextMonth = { _tag: 'OnNextMonth' };
}
