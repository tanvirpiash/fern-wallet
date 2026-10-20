import * as Result from '../exact/Result';
import { describe, expect, it } from 'vitest';
import { PositiveDouble } from './PositiveDouble';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('PositiveDoubleTest', () => {
  it('fails for zero', () => {
    shouldBeLeft(PositiveDouble.from(0.0));
  });

  it('fails for negative numbers', () => {
    shouldBeLeft(PositiveDouble.from(-1.0));
  });

  it('positive infinity', () => {
    shouldBeLeft(PositiveDouble.from(Number.POSITIVE_INFINITY));
  });

  it('negative infinity', () => {
    shouldBeLeft(PositiveDouble.from(Number.NEGATIVE_INFINITY));
  });

  it('works for positive numbers', () => {
    // given
    const number = 42.0;

    // when
    const res = PositiveDouble.from(number);

    // then
    expect(shouldBeRight(res)).toBe(PositiveDouble.unsafe(42.0));
  });
});
