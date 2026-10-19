import * as Result from 'effect/Result';
import type { PositiveValue } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonNegativeInt } from '@ivy/data/model/primitive/NonNegativeInt';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { StatSummary } from '../model/StatSummary';

export class StatSummaryBuilder {
  private count = 0;
  private readonly values = new Map<AssetCode, PositiveDouble>();

  process(value: PositiveValue): void {
    this.count++;
    const asset = value.asset;
    // Because it might overflow
    const result = PositiveDouble.from((this.values.get(asset)?.value ?? 0.0) + value.amount.value);
    if (Result.isSuccess(result)) {
      const newValue = result.success;
      this.values.set(asset, newValue);
    }
  }

  build(): StatSummary {
    return StatSummary({
      trnCount: NonNegativeInt.unsafe(this.count),
      values: this.values,
    });
  }
}
