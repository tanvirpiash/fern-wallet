/**
 * `MoneySum` gives exactly `Money.sum` of `Money.of` (value, scale, plain text), whatever the amounts: the fast integer
 * path and its fallbacks (exponent forms, long fractions, overflow, `Money` values) included.
 */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Money, MoneySum } from './decimal';

const same = (a: Money, b: Money) =>
  [a.toString(), a.scale, a.toNumber()].join('|') === [b.toString(), b.scale, b.toNumber()].join('|');

/** Amounts like the app's (cents, whole numbers, odd doubles) and edge values. */
const amount = fc.oneof(
  fc.integer({ min: -1_000_000, max: 1_000_000 }).map((cents) => cents / 100),
  fc.integer({ min: -9_999_999, max: 9_999_999 }),
  fc.double({ min: -1e12, max: 1e12, noNaN: true, noDefaultInfinity: true }),
  fc.constantFrom(0, -0, 0.1 + 0.2, 1e-5, 1.5e-4, 1e7, 1.2345678e7, 1e21, 1e-3, 9_999_999.999, 2 ** 53, 0.001),
);

describe('MoneySum', () => {
  it('equals Money.sum for any amounts added and subtracted', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(amount, fc.boolean()), { maxLength: 60 }), (items) => {
        const sum = new MoneySum();
        for (const [value, negative] of items) {
          if (negative) sum.subtract(value);
          else sum.add(value);
        }
        const expected = Money.sum(items, ([value, negative]) =>
          negative ? Money.of(value).negate() : Money.of(value),
        );
        return same(sum.toMoney(), expected);
      }),
      { numRuns: 3000 },
    );
  });

  it('adds Money values (converted amounts) beside the numbers', () => {
    const converted = Money.of(10).divPrecise(Money.of(3));
    const sum = new MoneySum();
    sum.add(1.25);
    sum.addMoney(converted);
    sum.add(2);
    expect(same(sum.toMoney(), Money.of(1.25).plus(converted).plus(Money.of(2)))).toBe(true);
  });

  it('nothing added is ZERO (scale 0); amounts that cancel keep their scale', () => {
    expect(same(new MoneySum().toMoney(), Money.ZERO)).toBe(true);
    const sum = new MoneySum();
    sum.add(1.25);
    sum.subtract(1.25);
    expect(sum.toMoney().toString()).toBe('0.00');
  });

  it('a running total past 2^53 stays exact', () => {
    const sum = new MoneySum();
    const values = Array.from({ length: 2000 }, (_, i) => 9_999_999.123456 - i);
    for (const value of values) sum.add(value);
    expect(same(sum.toMoney(), Money.sum(values, Money.of))).toBe(true);
  });
});
