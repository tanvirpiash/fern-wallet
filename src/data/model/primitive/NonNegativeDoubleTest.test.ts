import * as Result from 'effect/Result';
import { describe, expect, it } from 'vitest';
import { NonNegativeDouble } from './NonNegativeDouble';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('NonNegativeDoubleTest', () => {
  it('okay for zero', () => {
    expect(shouldBeRight(NonNegativeDouble.from(0.0)).value).toBe(0.0);
  });

  it('fails for negative numbers', () => {
    shouldBeLeft(NonNegativeDouble.from(-1.0));
  });

  it('positive infinity', () => {
    shouldBeLeft(NonNegativeDouble.from(Number.POSITIVE_INFINITY));
  });

  it('negative infinity', () => {
    shouldBeLeft(NonNegativeDouble.from(Number.NEGATIVE_INFINITY));
  });

  it('works for positive numbers', () => {
    // given
    const number = 42.0;

    // when
    const res = NonNegativeDouble.from(number);

    // then
    expect(shouldBeRight(res).value).toBe(42.0);
  });
});
