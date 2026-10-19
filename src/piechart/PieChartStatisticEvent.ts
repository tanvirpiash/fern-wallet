import type { Category } from '@ivy/data/model/Category';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { PieChartStatisticScreen } from '@ivy/navigation/Screens';

export type PieChartStatisticEvent =
  | PieChartStatisticEvent.OnStart
  | PieChartStatisticEvent.OnSelectNextMonth
  | PieChartStatisticEvent.OnSelectPreviousMonth
  | PieChartStatisticEvent.OnSetPeriod
  | PieChartStatisticEvent.OnCategoryClicked
  | PieChartStatisticEvent.OnShowMonthModal;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace PieChartStatisticEvent {
  export interface OnStart {
    readonly _tag: 'OnStart';
    readonly screen: PieChartStatisticScreen;
  }
  export function OnStart(p: Omit<OnStart, '_tag'>): OnStart {
    return { _tag: 'OnStart', ...p };
  }

  export interface OnSelectNextMonth {
    readonly _tag: 'OnSelectNextMonth';
  }
  export const OnSelectNextMonth: OnSelectNextMonth = { _tag: 'OnSelectNextMonth' };

  export interface OnSelectPreviousMonth {
    readonly _tag: 'OnSelectPreviousMonth';
  }
  export const OnSelectPreviousMonth: OnSelectPreviousMonth = { _tag: 'OnSelectPreviousMonth' };

  export interface OnSetPeriod {
    readonly _tag: 'OnSetPeriod';
    readonly timePeriod: TimePeriod;
  }
  export function OnSetPeriod(p: Omit<OnSetPeriod, '_tag'>): OnSetPeriod {
    return { _tag: 'OnSetPeriod', ...p };
  }

  export interface OnCategoryClicked {
    readonly _tag: 'OnCategoryClicked';
    readonly category: Category | null;
  }
  export function OnCategoryClicked(p: Omit<OnCategoryClicked, '_tag'>): OnCategoryClicked {
    return { _tag: 'OnCategoryClicked', ...p };
  }

  export interface OnShowMonthModal {
    readonly _tag: 'OnShowMonthModal';
    readonly timePeriod: TimePeriod | null;
  }
  export function OnShowMonthModal(p: Omit<OnShowMonthModal, '_tag'>): OnShowMonthModal {
    return { _tag: 'OnShowMonthModal', ...p };
  }
}
