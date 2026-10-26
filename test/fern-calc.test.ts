import { describe, expect, it } from 'vitest';
import {
  canConfirmAmount,
  evaluate,
  formatExpression,
  fromNumber,
  pressCalcKey,
  pressKey,
  type AmountKey,
  type CalcState,
} from '@fern/fern/ui/amount/calc';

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

describe('fern amount calculator — edge cases', () => {
  const nines: AmountKey[] = Array<AmountKey>(12).fill('9');

  it('leading zeros, repeated separators and operators', () => {
    expect(type(['0', '0', 'dot', '5'])).toBe('0.5');
    expect(type(['5', 'plus', '0', '0', '3'])).toBe('5+3');
    expect(type(['5', 'plus', 'dot', '5'])).toBe('5+0.5');
    expect(type(['5', 'dot', '5', 'dot', '5'])).toBe('5.55');
    expect(type(['5', 'dot', 'dot', 'plus', 'dot', 'dot', '1'])).toBe('5+0.1');
    expect(type(['minus', '5'])).toBe('5');
    expect(type(['5', 'plus', 'minus', 'times', 'divide', '2', 'equals'])).toBe('2.5');
    expect(type(['5', 'divide', '0', 'equals'])).toBe('5÷0');
    expect(evaluate('2+3×4−6÷2')).toBe(11);
    expect(type(nines.concat(['9']))).toBe('999999999999');
  });

  it('backspace and long-press clear', () => {
    expect(type(['1', '2', 'clear'])).toBe('');
    expect(type(['5', 'plus', 'back'])).toBe('5');
    expect(type(['dot', 'back', 'back'])).toBe('');
    expect(type(['back'])).toBe('');
    expect(type(['1', 'dot', '5', 'back', 'back', '2'])).toBe('12');
  });

  it('decimal-exact arithmetic (no binary floating-point residue)', () => {
    expect(evaluate('0.1×3')).toBe(0.3);
    expect(evaluate('1.1+2.2')).toBe(3.3);
    expect(evaluate('0.3−0.1')).toBe(0.2);
    expect(evaluate('4.35×100')).toBe(435);
  });

  it('results are rounded HALF_UP on the decimal value to the allowed decimals (user decision 2026-10-25)', () => {
    // 5.35 ÷ 2 = 2.675 exactly → 2.68 (the double 2.675 is 2.67499…, toFixed gave "2.67")
    expect(type(['5', 'dot', '3', '5', 'divide', '2', 'equals'])).toBe('2.68');
    // a pocket calculator's 0.13 (was HALF_EVEN: 0.12)
    expect(type(['0', 'dot', '2', '5', 'divide', '2', 'equals'])).toBe('0.13');
    expect(evaluate('0.25÷2', 2)).toBe(0.13);
    expect(evaluate('0−0.25÷2', 2)).toBe(-0.13);
    expect(type(['0', 'dot', '3', '5', 'divide', '2', 'equals'])).toBe('0.18');
    // a stored amount handed in rounds like its display (HALF_EVEN)
    expect(fromNumber(0.125)).toBe('0.12');
    expect(evaluate('10÷3', 2)).toBe(3.33);
    expect(evaluate('2÷3', 0)).toBe(1);
  });

  it('keeps rate precision beyond 8 decimals (12-decimal exchange rates)', () => {
    expect(evaluate('0.000000063', 12)).toBe(0.000000063);
    expect(evaluate('0.000000000123', 12)).toBe(0.000000000123);
    expect(evaluate('1÷158000', 12)).toBe(0.000006329114);
  });

  it('a huge result never turns into an exponent expression', () => {
    expect(evaluate([...nines, '×', ...nines].join(''))).toBeNull();
    const huge = type([...nines, 'times', ...nines, 'equals']);
    expect(huge).not.toMatch(/e/i);
    expect(type([...nines, 'times', '9', 'equals'])).toBe('8999999999991');
    expect(fromNumber(1e21)).toBe('');
    expect(fromNumber(123456789012.34)).toBe('123456789012.34');
  });

  it('never produces a negative zero', () => {
    expect(fromNumber(-0.001)).toBe('0');
    expect(fromNumber(-0)).toBe('0');
    expect(Object.is(evaluate('-0×5'), 0)).toBe(true);
    expect(Object.is(evaluate('-0.001', 2), 0)).toBe(true);
    expect(type(['5', 'minus', '5', 'sign'])).toBe('0');
  });
});

describe('currency decimals on the keypad', () => {
  it('a 0-decimal currency (JPY) takes no decimals and rounds results to whole units, HALF_UP', () => {
    expect(type(['1', '5', 'dot', '5'], '', 0)).toBe('155');
    expect(type(['5', 'divide', '2', 'equals'], '', 0)).toBe('3');
    expect(type(['7', 'divide', '2', 'equals'], '', 0)).toBe('4');
    expect(evaluate('5÷2', 0)).toBe(3);
  });

  it('a 3-decimal currency (KWD) takes 3 decimals', () => {
    expect(type(['1', 'dot', '2', '3', '4', '5'], '', 3)).toBe('1.234');
    expect(type(['1', 'divide', '8', 'equals'], '', 3)).toBe('0.125');
    expect(type(['1', 'divide', '1', '6', 'equals'], '', 3)).toBe('0.063');
  });
});

describe('typing after "="', () => {
  const calc = (keys: AmountKey[], start: CalcState = { expr: '', result: false }, decimals = 2): CalcState =>
    keys.reduce((s, k) => pressCalcKey(s, k, decimals), start);

  it('a digit starts a new number (was appended to the result: 8 = 5 → "85")', () => {
    expect(calc(['5', 'plus', '3', 'equals', '2']).expr).toBe('2');
    expect(calc(['1', '0', 'divide', '4', 'equals', '7', '1']).expr).toBe('71');
  });

  it('the decimal key starts a new "0." number', () => {
    expect(calc(['5', 'plus', '3', 'equals', 'dot', '5']).expr).toBe('0.5');
  });

  it('an operator continues from the result', () => {
    expect(calc(['5', 'plus', '3', 'equals', 'times', '2']).expr).toBe('8×2');
    expect(evaluate(calc(['5', 'plus', '3', 'equals', 'times', '2', 'equals']).expr)).toBe(16);
  });

  it('± keeps a result a result; backspace and an invalid "=" edit as usual', () => {
    expect(calc(['5', 'plus', '3', 'equals', 'sign', '1']).expr).toBe('1');
    expect(calc(['5', 'plus', '3', 'equals', 'back', '1']).expr).toBe('1');
    expect(calc(['1', '2', 'plus', '3', 'equals', 'back']).expr).toBe('1');
    expect(calc(['5', 'divide', '0', 'equals', '1']).expr).toBe('5÷1');
    expect(calc(['equals', '1']).expr).toBe('1');
  });

  it('typing before any "=" appends (an amount to edit keeps its digits)', () => {
    expect(calc(['4'], { expr: '12', result: false }).expr).toBe('124');
  });
});

describe('confirming an amount', () => {
  it('negative results only where negatives are allowed', () => {
    expect(canConfirmAmount(evaluate('5−8'), {})).toBe(false);
    expect(canConfirmAmount(evaluate('5−8'), { allowNegative: true })).toBe(true);
    expect(canConfirmAmount(-3, { requireValue: false })).toBe(false);
    expect(canConfirmAmount(-3, { requireValue: false, allowNegative: true })).toBe(true);
  });

  it('empty, zero and positive-only', () => {
    expect(canConfirmAmount(null, {})).toBe(false);
    expect(canConfirmAmount(null, { requireValue: false })).toBe(true);
    expect(canConfirmAmount(0, {})).toBe(true);
    expect(canConfirmAmount(0, { requirePositive: true })).toBe(false);
    expect(canConfirmAmount(0.5, { requirePositive: true })).toBe(true);
  });
});
