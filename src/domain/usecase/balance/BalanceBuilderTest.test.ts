import { describe, expect, it } from 'vitest';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonNegativeInt } from '@ivy/data/model/primitive/NonNegativeInt';
import { NonZeroDouble } from '@ivy/data/model/primitive/NonZeroDouble';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { StatSummary } from '@ivy/domain/model/StatSummary';
import { BalanceBuilder } from '@ivy/domain/usecase/BalanceBuilder';
import { AccountStats } from '@ivy/domain/usecase/account/AccountStatsUseCase';

const EUR = AssetCode.EUR;
const GBP = AssetCode.GBP;
const USD = AssetCode.USD;

describe('BalanceBuilderTest', () => {
  // enum class ValuesTestCase(val values: AccountStats, val expected: Map<AssetCode, NonZeroDouble>)
  const ValuesTestCase: Record<
    string,
    { readonly values: AccountStats; readonly expected: ReadonlyMap<AssetCode, NonZeroDouble> }
  > = {
    Empty: {
      values: AccountStats({
        income: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersIn: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map(),
    },
    OneDepositFromIncome: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(1),
          values: new Map([[EUR, positiveDouble(1.0)]]),
        }),
        transfersIn: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map([[EUR, nonZeroDouble(1.0)]]),
    },
    TwoInDiffCurrencyDepositsFromIncome: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(2),
          values: new Map([
            [EUR, positiveDouble(3.14)],
            [USD, positiveDouble(42.0)],
          ]),
        }),
        transfersIn: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map([
        [EUR, nonZeroDouble(3.14)],
        [USD, nonZeroDouble(42.0)],
      ]),
    },
    TwoInSameCurrencyDepositsFromIncomeAndTransfersIn: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(1),
          values: new Map([[EUR, positiveDouble(6.0)]]),
        }),
        transfersIn: StatSummary({
          trnCount: count(1),
          values: new Map([[EUR, positiveDouble(4.0)]]),
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map([[EUR, nonZeroDouble(10.0)]]),
    },
    TwoInDiffCurrencyDepositsFromIncomeAndTransfersIn: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(2),
          values: new Map([[EUR, positiveDouble(3.14)]]),
        }),
        transfersIn: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map([
        [EUR, nonZeroDouble(3.14)],
        [USD, nonZeroDouble(50.0)],
      ]),
    },
    TwoDepositsInDiffCurrencyIncomeAndOneTransferIn: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(2),
          values: new Map([
            [USD, positiveDouble(50.0)],
            [EUR, positiveDouble(3.14)],
          ]),
        }),
        transfersIn: StatSummary({
          trnCount: count(1),
          values: new Map([[GBP, positiveDouble(0.5)]]),
        }),
        expense: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
        transfersOut: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: StatSummary.Zero.values,
        }),
      }),
      expected: new Map([
        [EUR, nonZeroDouble(3.14)],
        [USD, nonZeroDouble(50.0)],
        [GBP, nonZeroDouble(0.5)],
      ]),
    },
    TwoWithdrawalsCurrencyExpensesAndTransferOut: {
      values: AccountStats({
        income: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: new Map(),
        }),
        transfersIn: StatSummary({
          trnCount: NonNegativeInt.Zero,
          values: new Map(),
        }),
        expense: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        transfersOut: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(0.5)]]),
        }),
      }),
      expected: new Map([[USD, nonZeroDouble(-50.5)]]),
    },
    TwoDepositsAndTwoWithdrawals: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        transfersIn: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(0.5)]]),
        }),
        expense: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        transfersOut: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(0.5)]]),
        }),
      }),
      expected: new Map(),
    },
    TwoDepositsAndTwoExpensesInDiffCurrencyAndTwoTransferOutInSame: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        transfersIn: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(0.5)]]),
        }),
        expense: StatSummary({
          trnCount: count(3),
          values: new Map([
            [USD, positiveDouble(50.0)],
            [EUR, positiveDouble(40.0)],
            [GBP, positiveDouble(3.15)],
          ]),
        }),
        transfersOut: StatSummary({
          trnCount: count(1),
          values: new Map([[GBP, positiveDouble(4.45)]]),
        }),
      }),
      expected: new Map([
        [USD, nonZeroDouble(0.5)],
        [EUR, nonZeroDouble(-40.0)],
        [GBP, nonZeroDouble(-7.6)],
      ]),
    },
    WhenBalanceIsZeroInAtLeastOneCurrency: {
      values: AccountStats({
        income: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
        transfersIn: StatSummary({
          trnCount: count(2),
          values: new Map([
            [USD, positiveDouble(50.0)],
            [EUR, positiveDouble(80.0)],
          ]),
        }),
        expense: StatSummary({
          trnCount: count(2),
          values: new Map([
            [USD, positiveDouble(50.0)],
            [EUR, positiveDouble(40.0)],
          ]),
        }),
        transfersOut: StatSummary({
          trnCount: count(1),
          values: new Map([[USD, positiveDouble(50.0)]]),
        }),
      }),
      expected: new Map([[EUR, nonZeroDouble(40.0)]]),
    },
  };

  it.each(Object.entries(ValuesTestCase))('builds balance [%s]', (_name, testCase) => {
    // given
    const stats = testCase.values;
    const balanceBuilder = new BalanceBuilder();

    // when
    balanceBuilder.processDeposits(/* incomes = */ stats.income.values, /* transfersIn = */ stats.transfersIn.values);
    balanceBuilder.processWithdrawals(
      /* expenses = */ stats.expense.values,
      /* transfersOut = */ stats.transfersOut.values,
    );
    const balance = balanceBuilder.build();

    // then
    expect(balance).toEqual(testCase.expected);
  });

  // companion object

  function count(count: number): NonNegativeInt {
    return NonNegativeInt.unsafe(count);
  }

  function positiveDouble(amount: number): PositiveDouble {
    return PositiveDouble.unsafe(amount);
  }

  function nonZeroDouble(amount: number): NonZeroDouble {
    return NonZeroDouble.unsafe(amount);
  }
});
