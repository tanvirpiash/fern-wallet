/**
 * `Money` follows Kotlin's `BigDecimal` operators (scale rules, HALF_EVEN division). The snapshot holds every result
 * as "value@scale"; it was recorded (C2) while each one was also checked against the `java.math.BigDecimal` port.
 */
import { describe, expect, it } from 'vitest';
import { Money } from './decimal';

const text = (money: Money) => `${money.toString()}@${money.scale}`;

const AMOUNTS = [0, 1, 100, 0.1 + 0.2, 1.5e-5, 12345678.9, 1e21, -3.7, 1 / 3, 2.675, 151.23, 0.92];

describe('Money', () => {
  it('Money.of = Double.toBigDecimal() (value and scale of Double.toString)', () => {
    expect(Money.of(100).toString()).toBe('100.0');
    expect(Money.of(1e21).scale).toBe(-20);
    expect(AMOUNTS.map((x) => text(Money.of(x)))).toMatchSnapshot();
  });

  it('plus / minus / times / div / negate / abs like BigDecimal', () => {
    const results: Record<string, string> = {};
    for (const a of AMOUNTS) {
      for (const b of AMOUNTS) {
        const [ma, mb] = [Money.of(a), Money.of(b)];
        results[`${a} + ${b}`] = text(ma.plus(mb));
        results[`${a} - ${b}`] = text(ma.minus(mb));
        results[`${a} * ${b}`] = text(ma.times(mb));
        if (b !== 0) results[`${a} / ${b}`] = text(ma.div(mb));
      }
      results[`-${a}`] = text(Money.of(a).negate());
      results[`|${a}|`] = text(Money.of(a).abs());
    }
    expect(results).toMatchSnapshot();
    expect(Money.of(10).div(Money.of(3)).toString()).toBe('3.3');
    expect(Money.of(100).div(Money.of(3)).toString()).toBe('33.3');
    expect(Money.of(1).div(Money.of(8)).toString()).toBe('0.1');
    expect(Money.of(10.25).div(Money.of(1)).toString()).toBe('10.25');
    expect(Money.of(1.5).plus(Money.of(2.25)).toString()).toBe('3.75');
    expect(Money.of(1.5).times(Money.of(2.25)).toString()).toBe('3.375');
    expect(Money.of(0.25).div(Money.of(10)).toString()).toBe('0.02'); // HALF_EVEN
    expect(() => Money.of(1).div(Money.ZERO)).toThrow('/ by zero');
  });

  it('equals compares the scale too; sum starts at ZERO', () => {
    expect(Money.of(0).equals(Money.ZERO)).toBe(false);
    expect(Money.ZERO.equals(Money.parse('0'))).toBe(true);
    expect(Money.of(0).compareTo(Money.ZERO)).toBe(0);
    expect(text(Money.sum([1.5, 2.25], (it) => Money.of(it)))).toBe('3.75@2');
    expect(Money.of(1e21).toNumber()).toBe(1e21);
  });

  it('a non-finite amount throws like BigDecimal(Double.toString())', () => {
    expect(() => Money.of(Infinity)).toThrow(
      `NumberFormatException: Character array is missing "exponent" mark 'e' or 'E'. (Infinity)`,
    );
    expect(() => Money.of(Number.NaN)).toThrow('(NaN)');
  });
});
