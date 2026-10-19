import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Option from 'effect/Option';
import * as fc from 'fast-check';
import type { AccountId } from '@ivy/data/model/Account';
import type { Expense, Income, Transfer } from '@ivy/data/model/Transaction';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { expense, income, transfer } from '@ivy/data/model/testing/ArbTransaction';
import { toNonEmptyList } from './ValueUtil';

/**
 * Kotest `Arb.Companion.*` list fixtures → fast-check arbitraries (named params → one params object, same names and
 * defaults). `Arb.list(gen, range = min..max)` → `fc.array(gen, { minLength: min, maxLength: max })`.
 */
interface ArbTransactionsParams {
  readonly account: AccountId;
  readonly asset: AssetCode;
  readonly min?: number;
  readonly max?: number;
}

export function nonEmptyTransfersOut({
  account,
  asset,
  min = 1,
  max = 100,
}: ArbTransactionsParams): fc.Arbitrary<NonEmptyReadonlyArray<Transfer>> {
  return transfersOut({
    account: account,
    asset: asset,
    min: Math.max(min, 1),
    max: max,
  }).map((it) => toNonEmptyList(it));
}

export function nonEmptyTransfersIn({
  account,
  asset,
  min = 1,
  max = 100,
}: ArbTransactionsParams): fc.Arbitrary<NonEmptyReadonlyArray<Transfer>> {
  return transfersIn({
    account: account,
    asset: asset,
    min: Math.max(min, 1),
    max: max,
  }).map((it) => toNonEmptyList(it));
}

export function nonEmptyIncomes({
  account,
  asset,
  min = 1,
  max = 100,
}: ArbTransactionsParams): fc.Arbitrary<NonEmptyReadonlyArray<Income>> {
  return incomes({
    account: account,
    asset: asset,
    min: Math.max(min, 1),
    max: max,
  }).map((it) => toNonEmptyList(it));
}

export function nonEmptyExpenses({
  account,
  asset,
  min = 1,
  max = 100,
}: ArbTransactionsParams): fc.Arbitrary<NonEmptyReadonlyArray<Expense>> {
  return expenses({
    account: account,
    asset: asset,
    min: Math.max(min, 1),
    max: max,
  }).map((it) => toNonEmptyList(it));
}

export function incomes({ account, asset, min = 0, max = 100 }: ArbTransactionsParams): fc.Arbitrary<Income[]> {
  return fc.array(
    income({
      accountId: Option.some(account),
      asset: Option.some(asset),
    }),
    { minLength: min, maxLength: max },
  );
}

export function expenses({ account, asset, min = 0, max = 100 }: ArbTransactionsParams): fc.Arbitrary<Expense[]> {
  return fc.array(
    expense({
      accountId: Option.some(account),
      asset: Option.some(asset),
    }),
    { minLength: min, maxLength: max },
  );
}

export function transfersOut({ account, asset, min = 0, max = 100 }: ArbTransactionsParams): fc.Arbitrary<Transfer[]> {
  return fc.array(
    transfer({
      fromAccount: Option.some(account),
      fromAsset: Option.some(asset),
    }),
    { minLength: min, maxLength: max },
  );
}

export function transfersIn({ account, asset, min = 0, max = 100 }: ArbTransactionsParams): fc.Arbitrary<Transfer[]> {
  return fc.array(
    transfer({
      toAccount: Option.some(account),
      toAsset: Option.some(asset),
    }),
    { minLength: min, maxLength: max },
  );
}
