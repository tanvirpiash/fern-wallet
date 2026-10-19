import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonNegativeInt } from '@ivy/data/model/primitive/NonNegativeInt';
import type { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';

export interface StatSummary {
  readonly trnCount: NonNegativeInt;
  readonly values: ReadonlyMap<AssetCode, PositiveDouble>;
}

export function StatSummary(p: StatSummary): StatSummary {
  return p;
}

// companion object
export namespace StatSummary {
  export const Zero: StatSummary = StatSummary({
    values: new Map(),
    trnCount: NonNegativeInt.Zero,
  });
}
