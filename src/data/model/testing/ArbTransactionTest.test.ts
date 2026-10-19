import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { describe, expect, it } from 'vitest';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { AccountId } from '../Account';
import { AssetCode } from '../primitive/AssetCode';
import { PositiveDouble } from '../primitive/PositiveDouble';
import { PositiveValue } from '../Value';
import { ArbTime, expense, income, transfer } from './ArbTransaction';
import { ModelFixtures } from './ModelFixtures';

describe('ArbTransactionTest', () => {
  it('generates arb income', () => {
    fc.assert(fc.property(income(), () => true));
  });

  it.each([false, true])('arb income respects passed params[settled=%s]', (settled) => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    const accountId = ModelFixtures.AccountId;
    const categoryId = ModelFixtures.CategoryId;
    const now = Instant.now();
    const amount = PositiveDouble.unsafe(42.37);
    const asset = AssetCode.USD;

    // when
    fc.assert(
      fc.property(
        income({
          accountId: Option.some(accountId),
          categoryId: Option.some(categoryId),
          settled: Option.some(settled),
          time: Option.some(ArbTime.Exactly({ time: now })),
          amount: Option.some(amount),
          asset: Option.some(asset),
          id: Option.some(transactionId),
        }),
        (income) => {
          // then
          expect(income.id).toBe(transactionId);
          expect(income.account).toBe(accountId);
          expect(income.category).toBe(categoryId);
          expect(income.settled).toBe(settled);
          expect(income.time.equals(now)).toBe(true);
          expect(income.value).toEqual(PositiveValue({ amount, asset }));
        },
      ),
    );
  });

  it('generates arb expense', () => {
    fc.assert(fc.property(expense(), () => true));
  });

  it.each([false, true])('arb expense respects passed params[settled=%s]', (settled) => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    const accountId = ModelFixtures.AccountId;
    const categoryId = ModelFixtures.CategoryId;
    const now = Instant.now();
    const amount = PositiveDouble.unsafe(42.37);
    const asset = AssetCode.USD;

    // when
    fc.assert(
      fc.property(
        expense({
          accountId: Option.some(accountId),
          categoryId: Option.some(categoryId),
          settled: Option.some(settled),
          time: Option.some(ArbTime.Exactly({ time: now })),
          amount: Option.some(amount),
          asset: Option.some(asset),
          id: Option.some(transactionId),
        }),
        (expense) => {
          // then
          expect(expense.id).toBe(transactionId);
          expect(expense.account).toBe(accountId);
          expect(expense.category).toBe(categoryId);
          expect(expense.settled).toBe(settled);
          expect(expense.time.equals(now)).toBe(true);
          expect(expense.value).toEqual(PositiveValue({ amount, asset }));
        },
      ),
    );
  });

  it('generates arb transfer', () => {
    fc.assert(fc.property(transfer(), (transfer) => transfer.fromAccount !== transfer.toAccount));
  });

  it.each([false, true])('arb transfer respects passed params[settled=%s]', (settled) => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    const categoryId = ModelFixtures.CategoryId;
    const now = Instant.now();
    const fromAccount = AccountId(UUID.randomUUID());
    const fromAmount = PositiveDouble.unsafe(42.37);
    const fromAsset = AssetCode.USD;
    const toAccount = AccountId(UUID.randomUUID());
    const toAmount = PositiveDouble.unsafe(3.14);
    const toAsset = AssetCode.EUR;

    // when
    fc.assert(
      fc.property(
        transfer({
          categoryId: Option.some(categoryId),
          settled: Option.some(settled),
          time: Option.some(ArbTime.Exactly({ time: now })),
          id: Option.some(transactionId),
          fromAccount: Option.some(fromAccount),
          fromAmount: Option.some(fromAmount),
          fromAsset: Option.some(fromAsset),
          toAccount: Option.some(toAccount),
          toAmount: Option.some(toAmount),
          toAsset: Option.some(toAsset),
        }),
        (transfer) => {
          // then
          expect(transfer.id).toBe(transactionId);
          expect(transfer.category).toBe(categoryId);
          expect(transfer.settled).toBe(settled);
          expect(transfer.time.equals(now)).toBe(true);
          expect(transfer.fromAccount).toBe(fromAccount);
          expect(transfer.fromValue).toEqual(PositiveValue({ amount: fromAmount, asset: fromAsset }));
          expect(transfer.toAccount).toBe(toAccount);
          expect(transfer.toValue).toEqual(PositiveValue({ amount: toAmount, asset: toAsset }));
        },
      ),
    );
  });

  it('generates arb transaction', () => {
    // NOTE(port): the Kotlin test (despite its name) generates `Arb.transfer()`; kept 1:1.
    fc.assert(fc.property(transfer(), () => true));
  });
});
