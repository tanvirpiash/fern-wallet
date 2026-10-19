import { describe, expect, it } from 'vitest';
import { PositiveValue } from '@ivy/data/model/Value';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonNegativeInt } from '@ivy/data/model/primitive/NonNegativeInt';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { StatSummary } from '@ivy/domain/model/StatSummary';
import { StatSummaryBuilder } from '@ivy/domain/usecase/StatSummaryBuilder';

describe('StatSummaryBuilderTest', () => {
  // enum class ValuesTestCase(val values: List<PositiveValue>, val expected: StatSummary)
  const ValuesTestCase: Record<string, { readonly values: readonly PositiveValue[]; readonly expected: StatSummary }> =
    {
      Empty: {
        values: [],
        expected: StatSummary.Zero,
      },
      One: {
        values: [value(1.0, AssetCode.EUR)],
        expected: StatSummary({
          trnCount: count(1),
          values: new Map([[AssetCode.EUR, amount(1.0)]]),
        }),
      },
      TwoInDiffCurrency: {
        values: [value(3.14, AssetCode.EUR), value(42.0, AssetCode.USD)],
        expected: StatSummary({
          trnCount: count(2),
          values: new Map([
            [AssetCode.EUR, amount(3.14)],
            [AssetCode.USD, amount(42.0)],
          ]),
        }),
      },
      TwoInSameCurrency: {
        values: [value(6.0, AssetCode.EUR), value(4.0, AssetCode.EUR)],
        expected: StatSummary({
          trnCount: count(2),
          values: new Map([[AssetCode.EUR, amount(10.0)]]),
        }),
      },
      TwoInSameCurrencyAndInDiffCurrency: {
        values: [value(6.0, AssetCode.EUR), value(4.0, AssetCode.EUR), value(50.0, AssetCode.USD)],
        expected: StatSummary({
          trnCount: count(3),
          values: new Map([
            [AssetCode.EUR, amount(10.0)],
            [AssetCode.USD, amount(50.0)],
          ]),
        }),
      },
      ThreeInSameCurrency: {
        values: [value(6.0, AssetCode.EUR), value(4.0, AssetCode.EUR), value(0.5, AssetCode.EUR)],
        expected: StatSummary({
          trnCount: count(3),
          values: new Map([[AssetCode.EUR, amount(10.5)]]),
        }),
      },
      ThreeInDiffCurrency: {
        values: [value(6.0, AssetCode.EUR), value(4.0, AssetCode.USD), value(0.5, AssetCode.GBP)],
        expected: StatSummary({
          trnCount: count(3),
          values: new Map([
            [AssetCode.EUR, amount(6.0)],
            [AssetCode.USD, amount(4.0)],
            [AssetCode.GBP, amount(0.5)],
          ]),
        }),
      },
    };

  it.each(Object.entries(ValuesTestCase))('builds stats summary [%s]', (_name, testCase) => {
    // given
    const statSummaryBuilder = new StatSummaryBuilder();

    // when
    testCase.values.forEach((it) => statSummaryBuilder.process(it));
    const statSummary = statSummaryBuilder.build();

    // then
    expect(statSummary).toEqual(testCase.expected);
  });

  it('handles 1x double overflow', () => {
    // given
    const statSummaryBuilder = new StatSummaryBuilder();

    // when
    statSummaryBuilder.process(value(3.14, AssetCode.EUR));
    statSummaryBuilder.process(value(Number.MAX_VALUE, AssetCode.EUR));
    const statSummary = statSummaryBuilder.build();

    // then
    expect(statSummary).toEqual(
      StatSummary({
        trnCount: count(2),
        values: new Map([[AssetCode.EUR, amount(Number.MAX_VALUE)]]),
      }),
    );
  });

  it('handles 2x double overflow', () => {
    // given
    const statSummaryBuilder = new StatSummaryBuilder();

    // when
    statSummaryBuilder.process(value(3.14, AssetCode.EUR));
    statSummaryBuilder.process(value(Number.MAX_VALUE, AssetCode.EUR));
    statSummaryBuilder.process(value(Number.MAX_VALUE, AssetCode.EUR));
    const statSummary = statSummaryBuilder.build();

    // then
    expect(statSummary).toEqual(
      StatSummary({
        trnCount: count(3),
        values: new Map([[AssetCode.EUR, amount(Number.MAX_VALUE)]]),
      }),
    );
  });

  // companion object

  function value(amount: number, asset: AssetCode): PositiveValue {
    return PositiveValue({ amount: PositiveDouble.unsafe(amount), asset: asset });
  }

  function count(count: number): NonNegativeInt {
    return NonNegativeInt.unsafe(count);
  }

  function amount(amount: number): PositiveDouble {
    return PositiveDouble.unsafe(amount);
  }
});
