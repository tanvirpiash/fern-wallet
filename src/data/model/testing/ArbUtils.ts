/**
 * Kotest `Arb` fixtures for `com.ivy.data.model` (`shared/data/model-testing`) → fast-check arbitraries.
 *
 * Convention: `fun Arb.Companion.foo(a: Option<X> = None): Arb<T>` → `export function foo({ a = Option.none() } = {}):
 * fc.Arbitrary<T>` (Arrow `Option` → `effect/Option`, Kotlin named params → one params object, same names/defaults).
 * Kotlin params of type `Arb<X>` → `fc.Arbitrary<X>`. Value-class results are interned, so `===` works on ids.
 *
 * Exports of `@ivy/data/model/testing/*`:
 * - ArbUtils:       notBlankTrimmedString(), maybe(arb), or(a, b), ofValue(a), positiveDoubleExact({ max }),
 *                   colorInt(), iconAsset(), getOrElseArb(option, orElse) [port helper for `opt.getOrElse { arb.bind() }`]
 * - ArbAccount:     account({ accountId, asset, includeInBalance, orderNum }), accountId()
 * - ArbCategory:    category({ categoryId }), categoryId()
 * - ArbTransaction: income({ accountId, categoryId, settled, time, amount, asset, id }),
 *                   expense({ accountId, categoryId, settled, time, amount, asset, id }),
 *                   transfer({ categoryId, settled, time, fromAccount, fromAmount, fromAsset, toAccount, toAmount,
 *                              toAsset, id }),
 *                   transaction({ account, fromAsset, toAsset }), transactionId(), assetCode(),
 *                   ArbTime (Before / After / Exactly)
 * - ArbValue:       value({ amount, asset }), MaxArbValueAllowed
 * - DoubleApproxAssertion: shouldBeApprox(self, other), shouldNotBeApprox(self, other), PercentageTolerance,
 *                   AssertionError
 * - ModelFixtures:  ModelFixtures.AccountId / .CategoryId / .TransactionId
 */
import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { isNotBlank } from '@ivy/kotlin/Kotlin';
import { ColorInt } from '../primitive/ColorInt';
import { IconAsset } from '../primitive/IconAsset';
import { NotBlankTrimmedString } from '../primitive/NotBlankTrimmedString';
import { PositiveDouble } from '../primitive/PositiveDouble';

// NOTE(port): Kotest 5 `Arb.string()` = 0..100 printable-ASCII code points; fast-check's default string unit is
// also printable ASCII ('grapheme-ascii'), so only the size distribution differs.
export function notBlankTrimmedString(): fc.Arbitrary<NotBlankTrimmedString> {
  return fc
    .string({ minLength: 0, maxLength: 100 })
    .filter((it) => isNotBlank(it.trim()))
    .map((it) => NotBlankTrimmedString.unsafe(it));
}

export function maybe<A>(arb: fc.Arbitrary<A>): fc.Arbitrary<A | null> {
  return fc.boolean().chain((shouldTake): fc.Arbitrary<A | null> => {
    if (shouldTake) {
      return arb;
    } else {
      return fc.constant(null);
    }
  });
}

export function or<A>(a: fc.Arbitrary<A>, b: fc.Arbitrary<A>): fc.Arbitrary<A> {
  return fc.boolean().chain((it) => {
    if (it) {
      return a;
    } else {
      return b;
    }
  });
}

export function ofValue<A>(a: A): fc.Arbitrary<A> {
  return fc.constant(a);
}

/** Kotest `Arb.positiveDouble(max, includeNonFiniteEdgeCases = false)` = `Arb.double(Double.MIN_VALUE, max, false)`. */
export function positiveDoubleExact({ max = Number.MAX_VALUE }: { max?: number } = {}): fc.Arbitrary<PositiveDouble> {
  return fc
    .double({ min: Number.MIN_VALUE, max, noNaN: true, noDefaultInfinity: true })
    .map((it) => PositiveDouble.unsafe(it));
}

export function colorInt(): fc.Arbitrary<ColorInt> {
  return fc.integer().map(ColorInt);
}

export function iconAsset(): fc.Arbitrary<IconAsset> {
  return notBlankTrimmedString().map((it) => IconAsset.unsafe(it.value.replace(/\s/g, '')));
}

/**
 * Port helper (not in Kotlin): `opt.getOrElse { arb.bind() }` inside an `arbitrary { }` builder →
 * the given value as a constant arbitrary, else the fallback arbitrary.
 */
export function getOrElseArb<A>(option: Option.Option<A>, orElse: () => fc.Arbitrary<A>): fc.Arbitrary<A> {
  return Option.match(option, {
    onNone: orElse,
    onSome: (it) => fc.constant(it),
  });
}
