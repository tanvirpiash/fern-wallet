import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import type { AssetCode } from '../primitive/AssetCode';
import type { PositiveDouble } from '../primitive/PositiveDouble';
import { PositiveValue } from '../Value';
import { assetCode } from './ArbTransaction';
import { getOrElseArb, positiveDoubleExact } from './ArbUtils';

export const MaxArbValueAllowed = 999_999_999_999.0;

export function value({
  amount = Option.none(),
  asset = Option.none(),
}: {
  amount?: Option.Option<PositiveDouble>;
  asset?: Option.Option<AssetCode>;
} = {}): fc.Arbitrary<PositiveValue> {
  return fc
    .record({
      amount: getOrElseArb(amount, () => positiveDoubleExact({ max: MaxArbValueAllowed })),
      asset: getOrElseArb(asset, () => assetCode()),
    })
    .map((it) => PositiveValue(it));
}
