import { describe, expect, it } from 'vitest';
import { moneyParts } from './moneyText';

const text = (amount: number, opts: Parameters<typeof moneyParts>[2] = {}, currency = 'USD'): string => {
  const p = moneyParts(amount, currency, opts);
  return p.sign + p.number;
};

describe('MoneyText parts', () => {
  it('an empty expense / income total has no sign ("−0.00" / "+0.00" were shown)', () => {
    expect(text(0, { kind: 'expense' })).toBe('0.00');
    expect(text(0, { kind: 'income' })).toBe('0.00');
    expect(text(-0, { kind: 'expense' })).toBe('0.00');
    expect(text(0.004, { kind: 'expense' })).toBe('0.00');
    expect(text(12.5, { kind: 'expense' })).toBe('−12.50');
    expect(text(12.5, { kind: 'income' })).toBe('+12.50');
  });

  it('neutral amounts keep their own sign, but never a negative zero', () => {
    expect(text(-0)).toBe('0.00');
    expect(text(-0.001)).toBe('0.00');
    expect(text(-5.5e-17)).toBe('0.00');
    expect(text(-0.006)).toBe('−0.01');
    expect(text(-1234.5)).toBe('−1,234.50');
    expect(text(0, { kind: 'expense', showSign: false })).toBe('0.00');
    expect(text(-0.0000000001, {}, 'BTC')).toBe('0');
  });

  it('compact from 100k on', () => {
    expect(text(99_999.99, { compact: true })).toBe('99,999.99');
    expect(text(-350_000, { compact: true })).toBe('−350k');
    expect(text(999_999, { compact: true })).toBe('1m');
    expect(text(1_250_000, { kind: 'expense', compact: true })).toBe('−1.25m');
  });
});
