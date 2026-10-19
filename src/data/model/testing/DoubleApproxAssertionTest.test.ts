import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { toInt } from '@ivy/kotlin/math';
import { MaxArbValueAllowed } from './ArbValue';
import { AssertionError, shouldBeApprox, shouldNotBeApprox } from './DoubleApproxAssertion';

interface DoubleApproxTestCase {
  readonly name: string;
  readonly a: number;
  readonly b: number;
  readonly approxTheSame: boolean;
}

const DoubleApproxTestCase: readonly DoubleApproxTestCase[] = [
  {
    name: 'ExactlyTheSame',
    a: 3.14,
    b: 3.14,
    approxTheSame: true,
  },
  {
    name: 'ApproxPI',
    a: 3.14,
    b: 3.13999999,
    approxTheSame: true,
  },
  {
    name: 'NotApproxPI',
    a: 3.14,
    b: 3.135,
    approxTheSame: false,
  },
  {
    name: 'RealMoneyNotApprox',
    a: 100.0,
    b: 99.99,
    approxTheSame: false,
  },
  {
    name: 'RealMoneyApprox',
    a: 100.0,
    b: 99.9999999,
    approxTheSame: true,
  },
  {
    name: 'RealMoneyBigNotApprox',
    a: 1_000_000.0,
    b: 999_999.0,
    approxTheSame: false,
  },
  {
    name: 'RealMoneyBigApprox',
    a: 1_000_000.0,
    b: 999_999.9,
    approxTheSame: true,
  },
];

function nonZeroScalar(): fc.Arbitrary<number> {
  return fc
    .integer({
      min: -toInt(MaxArbValueAllowed),
      max: toInt(MaxArbValueAllowed),
    })
    .filter((it) => it !== 0);
}

describe('DoubleApproxAssertionTest', () => {
  it.each(DoubleApproxTestCase)('double approx assertion[$name]', (testCase) => {
    // given
    const a = testCase.a;
    const b = testCase.b;

    // when
    let approxTheSame: boolean;
    try {
      shouldBeApprox(a, b);
      approxTheSame = true;
    } catch (e) {
      if (!(e instanceof AssertionError)) throw e;
      approxTheSame = false;
    }

    // then
    expect(approxTheSame).toBe(testCase.approxTheSame);
  });

  it('property - approx same values are always the same when scaled', () => {
    // given
    const a = 1.0;
    const b = 0.99999999;
    shouldBeApprox(a, b);

    fc.assert(
      fc.property(nonZeroScalar(), (scalar) => {
        // when
        const scaledA = a * scalar;
        const scaledB = b * scalar;

        // then
        shouldBeApprox(scaledA, scaledB);
      }),
    );
  });

  it('property - not approx same values are always diff when scaled', () => {
    // given
    const a = 1.0;
    const b = 0.99;
    shouldNotBeApprox(a, b);

    fc.assert(
      fc.property(nonZeroScalar(), (scalar) => {
        // when
        const scaledA = a * scalar;
        const scaledB = b * scalar;

        // then
        shouldNotBeApprox(scaledA, scaledB);
      }),
    );
  });
});
