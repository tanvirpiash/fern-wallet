import * as fc from 'fast-check';
import * as Result from 'effect/Result';
import { describe, expect, it } from 'vitest';
import { IconAsset } from '../primitive/IconAsset';
import { NotBlankTrimmedString } from '../primitive/NotBlankTrimmedString';
import { iconAsset, maybe, notBlankTrimmedString, positiveDoubleExact } from './ArbUtils';

describe('ArbUtilTest', () => {
  it('generates arb NotBlankTrimmedStrings', () => {
    fc.assert(fc.property(notBlankTrimmedString(), (it) => Result.isSuccess(NotBlankTrimmedString.from(it.value))));
  });

  it('generates arb PositiveDoubles', () => {
    fc.assert(fc.property(positiveDoubleExact(), (it) => it.value >= 0.0 && Number.isFinite(it.value)));
  });

  it('arb positive double respects max param', () => {
    fc.assert(fc.property(positiveDoubleExact({ max: 10.0 }), (it) => it.value <= 10.0));
  });

  it('arb maybe handles both cases', () => {
    // given
    let nonNullCaseGenerated = false;
    let nullCaseGenerated = false;

    // when
    fc.assert(
      fc.property(maybe(fc.integer()), (it) => {
        if (it != null) {
          nonNullCaseGenerated = true;
        } else {
          nullCaseGenerated = true;
        }
        return true;
      }),
    );

    // then
    expect(nonNullCaseGenerated).toBe(true);
    expect(nullCaseGenerated).toBe(true);
  });

  it('generates arb IconAsset', () => {
    fc.assert(fc.property(iconAsset(), (it) => Result.isSuccess(IconAsset.from(it.id))));
  });
});
