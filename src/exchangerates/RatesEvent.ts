import type { RateUi } from './data/RateUi';

export type RatesEvent = RatesEvent.Search | RatesEvent.RemoveOverride | RatesEvent.UpdateRate | RatesEvent.AddRate;

export namespace RatesEvent {
  export interface Search {
    readonly _tag: 'Search';
    readonly query: string;
  }

  export function Search(p: Omit<Search, '_tag'>): Search {
    return { _tag: 'Search', ...p };
  }

  export interface RemoveOverride {
    readonly _tag: 'RemoveOverride';
    readonly rate: RateUi;
  }

  export function RemoveOverride(p: Omit<RemoveOverride, '_tag'>): RemoveOverride {
    return { _tag: 'RemoveOverride', ...p };
  }

  export interface UpdateRate {
    readonly _tag: 'UpdateRate';
    readonly rate: RateUi;
    readonly newRate: number;
  }

  export function UpdateRate(p: Omit<UpdateRate, '_tag'>): UpdateRate {
    return { _tag: 'UpdateRate', ...p };
  }

  export interface AddRate {
    readonly _tag: 'AddRate';
    readonly rate: RateUi;
  }

  export function AddRate(p: Omit<AddRate, '_tag'>): AddRate {
    return { _tag: 'AddRate', ...p };
  }
}
