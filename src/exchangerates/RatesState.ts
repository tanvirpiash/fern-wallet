import type { ImmutableList } from '@ivy/kotlin/collections';
import type { RateUi } from './data/RateUi';

export interface RatesState {
  readonly baseCurrency: string;
  readonly manual: ImmutableList<RateUi>;
  readonly automatic: ImmutableList<RateUi>;
}

export function RatesState(p: RatesState): RatesState {
  return p;
}
