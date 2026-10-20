import * as fc from 'fast-check';
import * as Result from '../exact/Result';
import { describe, it } from 'vitest';
import { NonZeroDouble } from './NonZeroDouble';

/** kotest-assertions-arrow `shouldBeLeft()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

describe('NonZeroDoubleTest', () => {
  it('fails for zero', () => {
    shouldBeLeft(NonZeroDouble.from(0.0));
  });

  it('fails for infinity', () => {
    shouldBeLeft(NonZeroDouble.from(Number.POSITIVE_INFINITY));
    shouldBeLeft(NonZeroDouble.from(Number.NEGATIVE_INFINITY));
  });

  it('property - valid for all non-zero finite doubles', () => {
    fc.assert(
      fc.property(
        fc.double({ noNaN: true, noDefaultInfinity: true }).filter((it) => it !== 0.0),
        (double) => Result.getOrNull(NonZeroDouble.from(double))?.value === double,
      ),
    );
  });
});
