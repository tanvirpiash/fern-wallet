import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { Instant, LocalDateTime, ZoneOffset } from '@ivy/java/time';
import type { AccountId } from '../Account';
import type { CategoryId } from '../Category';
import { AssetCode } from '../primitive/AssetCode';
import type { PositiveDouble } from '../primitive/PositiveDouble';
import { Expense, Income, type Transaction, TransactionId, TransactionMetadata, Transfer } from '../Transaction';
import { accountId } from './ArbAccount';
import { categoryId } from './ArbCategory';
import { getOrElseArb, maybe, notBlankTrimmedString } from './ArbUtils';
import { value } from './ArbValue';

function emptyMetadata(): TransactionMetadata {
  return TransactionMetadata({
    recurringRuleId: null,
    loanId: null,
    paidForDateTime: null,
    loanRecordId: null,
  });
}

export function income({
  accountId: accountIdOpt = Option.none(),
  categoryId: categoryIdOpt = Option.none(),
  settled = Option.none(),
  time = Option.none(),
  amount = Option.none(),
  asset = Option.none(),
  id = Option.none(),
}: {
  accountId?: Option.Option<AccountId>;
  categoryId?: Option.Option<CategoryId | null>;
  settled?: Option.Option<boolean>;
  time?: Option.Option<ArbTime>;
  amount?: Option.Option<PositiveDouble>;
  asset?: Option.Option<AssetCode>;
  id?: Option.Option<TransactionId>;
} = {}): fc.Arbitrary<Income> {
  return fc
    .record({
      id: getOrElseArb(id, () => transactionId()),
      title: maybe(notBlankTrimmedString()),
      description: maybe(notBlankTrimmedString()),
      category: getOrElseArb(categoryIdOpt, () => maybe(categoryId())),
      time: arbInstant(time),
      settled: getOrElseArb(settled, () => fc.boolean()),
      value: value({ amount, asset }),
      account: getOrElseArb(accountIdOpt, () => accountId()),
    })
    .map((it) => Income({ ...it, metadata: emptyMetadata(), tags: [] }));
}

export function expense({
  accountId: accountIdOpt = Option.none(),
  categoryId: categoryIdOpt = Option.none(),
  settled = Option.none(),
  time = Option.none(),
  amount = Option.none(),
  asset = Option.none(),
  id = Option.none(),
}: {
  accountId?: Option.Option<AccountId>;
  categoryId?: Option.Option<CategoryId | null>;
  settled?: Option.Option<boolean>;
  time?: Option.Option<ArbTime>;
  amount?: Option.Option<PositiveDouble>;
  asset?: Option.Option<AssetCode>;
  id?: Option.Option<TransactionId>;
} = {}): fc.Arbitrary<Expense> {
  return fc
    .record({
      id: getOrElseArb(id, () => transactionId()),
      title: maybe(notBlankTrimmedString()),
      description: maybe(notBlankTrimmedString()),
      category: getOrElseArb(categoryIdOpt, () => maybe(categoryId())),
      time: arbInstant(time),
      settled: getOrElseArb(settled, () => fc.boolean()),
      value: value({ amount, asset }),
      account: getOrElseArb(accountIdOpt, () => accountId()),
    })
    .map((it) => Expense({ ...it, metadata: emptyMetadata(), tags: [] }));
}

export function transfer({
  categoryId: categoryIdOpt = Option.none(),
  settled = Option.none(),
  time = Option.none(),
  fromAccount = Option.none(),
  fromAmount = Option.none(),
  fromAsset = Option.none(),
  toAccount = Option.none(),
  toAmount = Option.none(),
  toAsset = Option.none(),
  id = Option.none(),
}: {
  categoryId?: Option.Option<CategoryId | null>;
  settled?: Option.Option<boolean>;
  time?: Option.Option<ArbTime>;
  fromAccount?: Option.Option<AccountId>;
  fromAmount?: Option.Option<PositiveDouble>;
  fromAsset?: Option.Option<AssetCode>;
  toAccount?: Option.Option<AccountId>;
  toAmount?: Option.Option<PositiveDouble>;
  toAsset?: Option.Option<AssetCode>;
  id?: Option.Option<TransactionId>;
} = {}): fc.Arbitrary<Transfer> {
  return getOrElseArb(fromAccount, () => accountId()).chain((fromAccountVal) =>
    fc
      .record({
        id: getOrElseArb(id, () => transactionId()),
        title: maybe(notBlankTrimmedString()),
        description: maybe(notBlankTrimmedString()),
        category: getOrElseArb(categoryIdOpt, () => maybe(categoryId())),
        time: arbInstant(time),
        settled: getOrElseArb(settled, () => fc.boolean()),
        fromValue: value({ amount: fromAmount, asset: fromAsset }),
        toAccount: getOrElseArb(toAccount, () => accountId().filter((it) => it !== fromAccountVal)),
        toValue: value({ amount: toAmount, asset: toAsset }),
      })
      .map((it) =>
        Transfer({
          ...it,
          metadata: emptyMetadata(),
          tags: [],
          fromAccount: fromAccountVal,
        }),
      ),
  );
}

export function transaction({
  account = Option.none(),
  fromAsset = Option.none(),
  toAsset = Option.none(),
}: {
  account?: Option.Option<AccountId>;
  fromAsset?: Option.Option<AssetCode>;
  toAsset?: Option.Option<AssetCode>;
} = {}): fc.Arbitrary<Transaction> {
  return fc.integer({ min: 1, max: 3 }).chain((it): fc.Arbitrary<Transaction> => {
    switch (it) {
      case 1:
        return income({
          accountId: account,
          asset: fromAsset,
        });

      case 2:
        return expense({
          accountId: account,
          asset: fromAsset,
        });

      case 3:
        return transfer({
          fromAccount: account,
          fromAsset: fromAsset,
          toAsset: toAsset,
        });

      default:
        throw new Error("Arb.Companion.Transaction error - it's not your test but the test utils.");
    }
  });
}

export function transactionId(): fc.Arbitrary<TransactionId> {
  return fc.uuid({ version: 4 }).map(TransactionId);
}

export function assetCode(): fc.Arbitrary<AssetCode> {
  return notBlankTrimmedString().map((it) => AssetCode.unsafe(it.value));
}

/**
 * Kotest `Arb.instant(minValue, maxValue)`: uniform epoch second + nano within the (inclusive) bounds.
 * fast-check's `bigInt` bias towards the bounds plays the role of Kotest's `[minValue, maxValue]` edge cases.
 */
function instantArb(minValue: Instant, maxValue: Instant): fc.Arbitrary<Instant> {
  return fc
    .tuple(
      fc.bigInt({ min: BigInt(minValue.epochSecond()), max: BigInt(maxValue.epochSecond()) }),
      fc.integer({ min: 0, max: 999_999_999 }),
    )
    .map(([epochSecond, nanos]) => {
      const seconds = Number(epochSecond);
      let nano = nanos;
      if (seconds === minValue.epochSecond() && nano < minValue.nano()) nano = minValue.nano();
      if (seconds === maxValue.epochSecond() && nano > maxValue.nano()) nano = maxValue.nano();
      return Instant.ofEpochSecond(seconds, nano);
    });
}

function minOfInstant(a: Instant, b: Instant): Instant {
  return a.compareTo(b) <= 0 ? a : b;
}

function maxOfInstant(a: Instant, b: Instant): Instant {
  return a.compareTo(b) >= 0 ? a : b;
}

function arbInstant(time: Option.Option<ArbTime>): fc.Arbitrary<Instant> {
  // Because of legacy timezone conversions
  // NOTE(port): Kotlin `TimeUnit.SECONDS.toDays(365 * 4)` is 0 (1460 seconds < 1 day) - kept as is.
  const safeOffset = Math.trunc((365 * 4) / 86_400);
  // NOTE(port): java.time `Instant.MIN/MAX` are ±1_000_000_000 years, js-joda's are ±1_000_000 years
  // (JS numbers), so generated instants span a narrower range than in Kotlin. js-joda's LocalDateTime range (±999_999 y)
  // is also narrower than its Instant range, so the outermost year would throw on `atZone(...).toLocalDateTime()`
  // (≈1e-6 per instant; Java has the same edge at ±1e9 y where it's negligible) → clamp to LocalDateTime.MIN/MAX ∓ 1 day.
  const safeMaxValue = LocalDateTime.MAX.minusDays(1).toInstant(ZoneOffset.UTC).minusSeconds(safeOffset);
  const safeMinValue = LocalDateTime.MIN.plusDays(1).toInstant(ZoneOffset.UTC).plusSeconds(safeOffset);
  if (Option.isNone(time)) {
    // Kotest `.removeEdgecases()` → no bias towards the bounds.
    return fc.noBias(instantArb(safeMinValue, safeMaxValue));
  }
  const arbTime = time.value;
  switch (arbTime._tag) {
    case 'Before':
      return instantArb(safeMinValue, minOfInstant(arbTime.before, safeMaxValue));
    case 'After':
      return instantArb(maxOfInstant(arbTime.after, safeMinValue), safeMaxValue);
    case 'Exactly':
      return fc.constant(arbTime.time);
  }
}

export type ArbTime = ArbTime.Before | ArbTime.After | ArbTime.Exactly;

export namespace ArbTime {
  export interface Before {
    readonly _tag: 'Before';
    readonly before: Instant;
  }
  export function Before(p: Omit<Before, '_tag'>): Before {
    return { _tag: 'Before', ...p };
  }

  export interface After {
    readonly _tag: 'After';
    readonly after: Instant;
  }
  export function After(p: Omit<After, '_tag'>): After {
    return { _tag: 'After', ...p };
  }

  export interface Exactly {
    readonly _tag: 'Exactly';
    readonly time: Instant;
  }
  export function Exactly(p: Omit<Exactly, '_tag'>): Exactly {
    return { _tag: 'Exactly', ...p };
  }
}
