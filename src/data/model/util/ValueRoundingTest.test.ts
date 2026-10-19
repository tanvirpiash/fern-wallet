import { describe, expect, it } from 'vitest';
import { AssetCode } from '../primitive/AssetCode';
import { PositiveDouble } from '../primitive/PositiveDouble';
import { PositiveValue } from '../Value';
import { round } from './ValueRounding';

interface RoundingTestCase {
  readonly name: string;
  readonly double: number;
  readonly expectedRounded: number;
}

const RoundingTestCase: readonly RoundingTestCase[] = [
  {
    name: 'Pi',
    // oxlint-disable-next-line oxc/approx-constant -- test data, 1:1 with Kotlin
    double: 3.14159265359,
    expectedRounded: 3.14,
  },
  {
    name: 'RoundHalfUp',
    double: 0.005,
    expectedRounded: 0.01,
  },
  {
    name: 'RoundUp',
    double: 0.006,
    expectedRounded: 0.01,
  },
  {
    name: 'RoundDown',
    double: 1.004,
    expectedRounded: 1.0,
  },
  {
    name: 'AnotherExample',
    double: 1.996,
    expectedRounded: 2.0,
  },
];

describe('ValueRoundingTest', () => {
  it.each(RoundingTestCase)('rounds value correctly[$name]', (testCase) => {
    // given
    const value = PositiveValue({
      amount: PositiveDouble.unsafe(testCase.double),
      asset: AssetCode.EUR,
    });

    // when
    const roundedValue = round(value, 2);

    // then
    expect(roundedValue.amount.value).toBe(testCase.expectedRounded);
    expect(roundedValue.asset).toBe(AssetCode.EUR);
  });
});
