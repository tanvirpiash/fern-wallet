/** `Money` follows Kotlin's `BigDecimal` operators (scale rules, HALF_EVEN division) — checked against `java.math`. */
import { describe, expect, it } from 'vitest';
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import { Money } from './decimal';

const same = (money: Money, big: BigDecimal) => {
  expect(money.toString()).toBe(big.toPlainString());
  expect(money.scale).toBe(big.scale);
};

const AMOUNTS = [0, 1, 100, 0.1 + 0.2, 1.5e-5, 12345678.9, 1e21, -3.7, 1 / 3, 2.675, 151.23, 0.92];

describe('Money', () => {
  it('Money.of = Double.toBigDecimal() (value and scale of Double.toString)', () => {
    expect(Money.of(100).toString()).toBe('100.0');
    expect(Money.of(1e21).scale).toBe(-20);
    for (const x of AMOUNTS) same(Money.of(x), toBigDecimal(x));
  });

  it('plus / minus / times / div / negate / abs like BigDecimal', () => {
    for (const a of AMOUNTS) {
      for (const b of AMOUNTS) {
        const [ma, mb, ba, bb] = [Money.of(a), Money.of(b), toBigDecimal(a), toBigDecimal(b)];
        same(ma.plus(mb), ba.plus(bb));
        same(ma.minus(mb), ba.minus(bb));
        same(ma.times(mb), ba.times(bb));
        if (b !== 0) same(ma.div(mb), ba.div(bb));
      }
      same(Money.of(a).negate(), toBigDecimal(a).negate());
      same(Money.of(a).abs(), toBigDecimal(a).abs());
    }
    expect(Money.of(10).div(Money.of(3)).toString()).toBe('3.3');
    expect(Money.of(0.25).div(Money.of(10)).toString()).toBe('0.02'); // HALF_EVEN
    expect(() => Money.of(1).div(Money.ZERO)).toThrow('/ by zero');
  });

  it('equals compares the scale too; sum starts at ZERO', () => {
    expect(Money.of(0).equals(Money.ZERO)).toBe(false);
    expect(Money.ZERO.equals(Money.parse('0'))).toBe(true);
    expect(Money.of(0).compareTo(Money.ZERO)).toBe(0);
    same(
      Money.sum([1.5, 2.25], (it) => Money.of(it)),
      BigDecimal.ZERO.plus(toBigDecimal(1.5)).plus(toBigDecimal(2.25)),
    );
    expect(Money.of(1e21).toNumber()).toBe(1e21);
  });
});
