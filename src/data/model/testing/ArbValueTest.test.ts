import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { describe, it } from 'vitest';
import { AssetCode } from '../primitive/AssetCode';
import { PositiveDouble } from '../primitive/PositiveDouble';
import { MaxArbValueAllowed, value } from './ArbValue';

describe('ArbValueTest', () => {
  it('generates arb values', () => {
    fc.assert(fc.property(value(), (value) => value.amount.value <= MaxArbValueAllowed));
  });

  it('arb value respects params', () => {
    fc.assert(
      fc.property(
        value({
          amount: Option.some(PositiveDouble.unsafe(3.14)),
          asset: Option.some(AssetCode.EUR),
        }),
        (value) => value.amount.value === 3.14 && value.asset === AssetCode.EUR,
      ),
    );
  });
});
