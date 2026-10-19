import { describe, expect, it } from 'vitest';
import { evaluate, formatExpression, fromNumber, pressKey, type AmountKey } from '@ivy/fern/ui/amount/calc';

function type(keys: AmountKey[], start = '', decimals = 2): string {
  return keys.reduce((e, k) => pressKey(e, k, decimals), start);
}

describe('fern amount calculator', () => {
  it('limits decimals and drops leading zeros', () => {
    expect(type(['0', '0', '5'])).toBe('5');
    expect(type(['1', 'dot', '2', '3', '4'])).toBe('1.23');
    expect(type(['dot', '5'])).toBe('0.5');
    expect(type(['1', 'dot', 'dot', '5'])).toBe('1.5');
    expect(type(['7', 'dot'], '', 0)).toBe('7');
  });

  it('replaces a trailing operator and ignores a leading one', () => {
    expect(type(['plus'])).toBe('');
    expect(type(['5', 'plus', 'times', '2'])).toBe('5×2');
    expect(type(['5', 'dot', 'minus', '1'])).toBe('5−1');
  });

  it('evaluates with precedence', () => {
    expect(evaluate('2+3×4')).toBe(14);
    expect(evaluate('10÷4−1')).toBe(1.5);
    expect(evaluate('0.1+0.2')).toBe(0.3);
    expect(evaluate('5÷0')).toBeNull();
    expect(evaluate('5+')).toBe(5);
    expect(evaluate('')).toBeNull();
    expect(type(['1', '0', 'divide', '3', 'equals'])).toBe('3.33');
  });

  it('formats localized expressions', () => {
    expect(formatExpression('1234567.5+12', ',', '.')).toBe('1.234.567,5 + 12');
    expect(fromNumber(12.5)).toBe('12.5');
    expect(fromNumber(12)).toBe('12');
    expect(fromNumber(null)).toBe('');
  });

  it('sign key toggles a leading minus and negates a pending expression', () => {
    expect(type(['sign'])).toBe('');
    expect(type(['5', 'sign'])).toBe('-5');
    expect(type(['5', 'sign', 'sign'])).toBe('5');
    expect(type(['5', 'sign', '0'])).toBe('-50');
    expect(type(['5', 'sign', 'back', 'back'])).toBe('');
    expect(type(['5', 'plus', '3', 'sign'])).toBe('-8');
    expect(evaluate('-5')).toBe(-5);
    expect(evaluate('-5+3')).toBe(-2);
    expect(formatExpression('-1234.5')).toBe('−1,234.5');
  });
});
