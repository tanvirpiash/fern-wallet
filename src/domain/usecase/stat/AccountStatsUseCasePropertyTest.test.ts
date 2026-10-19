import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Effect from 'effect/Effect';
import * as fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import type { AccountId } from '@ivy/data/model/Account';
import {
  type Expense,
  type Income,
  type Transaction,
  type Transfer,
  getFromAccount,
  getToAccount,
} from '@ivy/data/model/Transaction';
import type { PositiveValue } from '@ivy/data/model/Value';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NonNegativeInt } from '@ivy/data/model/primitive/NonNegativeInt';
import { ModelFixtures } from '@ivy/data/model/testing/ModelFixtures';
import { transaction } from '@ivy/data/model/testing/ArbTransaction';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { StatSummary } from '@ivy/domain/model/StatSummary';
import { shouldBeApprox } from '@ivy/domain/model/StatSummaryAssertion';
import {
  nonEmptyExpenses,
  nonEmptyIncomes,
  nonEmptyTransfersIn,
  nonEmptyTransfersOut,
} from '@ivy/domain/ArbTransactionsUtil';
import { sum } from '@ivy/domain/ValueUtil';
import { AccountStats, AccountStatsUseCase } from '@ivy/domain/usecase/account/AccountStatsUseCase';
import type { ExchangeUseCase } from '@ivy/domain/usecase/exchange/ExchangeUseCase';

describe('AccountStatsUseCasePropertyTest', () => {
  let useCase: AccountStatsUseCase;

  beforeEach(() => {
    useCase = new AccountStatsUseCase(
      /* dispatchers = */ TestDispatchersProvider,
      /* accountRepository = */ {} as unknown as AccountRepository, // mockk()
      /* exchangeUseCase = */ {} as unknown as ExchangeUseCase, // mockk()
    );
  });

  it('property - ignores irrelevant transactions', async () => {
    // given
    const account = ModelFixtures.AccountId;
    const arbIrrelevantTransaction = transaction().filter(
      (trn) => getFromAccount(trn) !== account && getToAccount(trn) !== account,
    );

    await fc.assert(
      fc.asyncProperty(fc.array(arbIrrelevantTransaction), async (trns) => {
        // when
        const stats = await Effect.runPromise(useCase.calculate(account, trns));

        // then
        expect(stats).toEqual(AccountStats.Zero);
      }),
    );
  });

  it('property - aggregates incomes for account', () =>
    aggregationTestsCase(
      /* arbTrns = */ (acc, asset) => nonEmptyIncomes({ account: acc, asset: asset }),
      /* extractValue = */ (it: Income) => it.value,
      /* expectedResultSelector = */ (it) => it.income,
    ));

  it('property - aggregates expenses for account', () =>
    aggregationTestsCase(
      /* arbTrns = */ (acc, asset) => nonEmptyExpenses({ account: acc, asset: asset }),
      /* extractValue = */ (it: Expense) => it.value,
      /* expectedResultSelector = */ (it) => it.expense,
    ));

  it('property - aggregates transfer-out for account', () =>
    aggregationTestsCase(
      /* arbTrns = */ (acc, asset) => nonEmptyTransfersOut({ account: acc, asset: asset }),
      /* extractValue = */ (it: Transfer) => it.fromValue,
      /* expectedResultSelector = */ (it) => it.transfersOut,
    ));

  it('property - aggregates transfer-in for account', () =>
    aggregationTestsCase(
      /* arbTrns = */ (acc, asset) => nonEmptyTransfersIn({ account: acc, asset: asset }),
      /* extractValue = */ (it: Transfer) => it.toValue,
      /* expectedResultSelector = */ (it) => it.transfersIn,
    ));

  async function aggregationTestsCase<T extends Transaction>(
    arbTrns: (account: AccountId, asset: AssetCode) => fc.Arbitrary<NonEmptyReadonlyArray<T>>,
    extractValue: (trn: T) => PositiveValue,
    expectedResultSelector: (stats: AccountStats) => StatSummary,
  ): Promise<void> {
    // given
    const account = ModelFixtures.AccountId;
    const arbEurTrns = arbTrns(account, AssetCode.EUR);
    const arbUsdTrns = arbTrns(account, AssetCode.USD);
    const arbGpbTrns = arbTrns(account, AssetCode.GBP);

    // NOTE(port): `.shuffled()` draws its permutation from fast-check (`fc.gen()`), so failures stay reproducible.
    await fc.assert(
      fc.asyncProperty(arbEurTrns, arbUsdTrns, arbGpbTrns, fc.gen(), async (eurTrns, usdTrns, gbpTrns, g) => {
        // given
        const trns = shuffled(g, [...eurTrns, ...usdTrns, ...gbpTrns]);
        const expectedEur = sum(mapNel(eurTrns, extractValue));
        const expectedUsd = sum(mapNel(usdTrns, extractValue));
        const expectedGbp = sum(mapNel(gbpTrns, extractValue));
        const extractedTrnsCount = eurTrns.length + usdTrns.length + gbpTrns.length;

        // when
        const accStats = await Effect.runPromise(useCase.calculate(account, trns));

        // then
        shouldBeApprox(
          expectedResultSelector(accStats),
          StatSummary({
            trnCount: NonNegativeInt.unsafe(extractedTrnsCount),
            values: new Map([
              [AssetCode.EUR, expectedEur],
              [AssetCode.USD, expectedUsd],
              [AssetCode.GBP, expectedGbp],
            ]),
          }),
        );
      }),
    );
  }
});

/** `NonEmptyList.map(f)` */
function mapNel<A, B>(self: NonEmptyReadonlyArray<A>, f: (a: A) => B): NonEmptyReadonlyArray<B> {
  return self.map(f) as unknown as NonEmptyReadonlyArray<B>;
}

/** Kotlin `List.shuffled()` with fast-check's randomness. */
function shuffled<T>(g: fc.GeneratorValue, list: readonly T[]): T[] {
  return g(fc.shuffledSubarray, list as T[], { minLength: list.length, maxLength: list.length });
}
