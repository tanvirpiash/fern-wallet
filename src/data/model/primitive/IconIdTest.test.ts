import * as Result from '../exact/Result';
import { describe, expect, it } from 'vitest';
import { IconAsset } from './IconAsset';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('IconIdTest', () => {
  it('fails for blank ids', () => {
    shouldBeLeft(IconAsset.from(''));
    shouldBeLeft(IconAsset.from(' '));
    shouldBeLeft(IconAsset.from('   '));
  });

  it('fails for icon ids containing spaces', () => {
    shouldBeLeft(IconAsset.from('icon 1'));
  });

  it('icon ids should be always lowercase and trimmed', () => {
    // given
    const rawInput = ' iCoN ';

    // when
    const res = IconAsset.from(rawInput);

    // then
    expect(shouldBeRight(res)).toBe(IconAsset.unsafe('icon'));
  });
});
