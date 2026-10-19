import * as fc from 'fast-check';
import * as Result from 'effect/Result';
import { describe, it } from 'vitest';
import { PositiveInt } from './PositiveInt';

describe('PositiveIntTest', () => {
  it('valid when GT 0', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1 }), (number) => Result.getOrNull(PositiveInt.from(number))?.value === number),
    );
  });

  it('invalid when LTE 0', () => {
    fc.assert(fc.property(fc.integer({ max: 0 }), (number) => Result.isFailure(PositiveInt.from(number))));
  });
});
