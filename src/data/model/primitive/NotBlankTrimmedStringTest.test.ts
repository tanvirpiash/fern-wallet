import * as Result from '../exact/Result';
import { describe, expect, it } from 'vitest';
import { NotBlankTrimmedString } from './NotBlankTrimmedString';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('NotBlankTrimmedStringTest', () => {
  it('fails for blank strings', () => {
    shouldBeLeft(NotBlankTrimmedString.from(''));
    shouldBeLeft(NotBlankTrimmedString.from(' '));
    shouldBeLeft(NotBlankTrimmedString.from('  '));
  });

  it('trims blanks space', () => {
    // given
    const rawInput = ' abc ';

    // when
    const res = NotBlankTrimmedString.from(rawInput);

    // then
    expect(shouldBeRight(res)).toBe(NotBlankTrimmedString.unsafe('abc'));
  });
});
