import * as fc from 'fast-check';
import * as Result from 'effect/Result';
import { describe, expect, it } from 'vitest';
import { NonNegativeInt } from './NonNegativeInt';

describe('NonNegativeIntTest', () => {
  it('valid when GTE 0', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0 }), (number) => Result.getOrNull(NonNegativeInt.from(number))?.value === number),
    );
  });

  it('invalid when LT 0', () => {
    fc.assert(fc.property(fc.integer({ max: -1 }), (number) => Result.isFailure(NonNegativeInt.from(number))));
  });

  it('zero is valid', () => {
    expect(NonNegativeInt.Zero.value).toBe(0);
  });
});
