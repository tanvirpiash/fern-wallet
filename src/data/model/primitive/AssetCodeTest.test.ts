import * as Result from '../exact/Result';
import { describe, expect, it } from 'vitest';
import { AssetCode } from './AssetCode';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('AssetCodeTest', () => {
  it('fails for blank asset codes', () => {
    shouldBeLeft(AssetCode.from(''));
    shouldBeLeft(AssetCode.from(' '));
    shouldBeLeft(AssetCode.from('   '));
  });

  it('asset codes should be always uppercase and trimmed', () => {
    // given
    const rawInput = ' usd ';

    // when
    const res = AssetCode.from(rawInput);

    // then
    expect(shouldBeRight(res)).toBe(AssetCode.unsafe('USD'));
  });
});
