/**
 * Amount texts like Kotlin's `AmountFormatting.kt` / `java.text.DecimalFormat` / `String.format` (cases of the old
 * `java.text` port's tests; C2 checked every helper against the old code over 40 numbers × 10 locales).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { Locale } from '@ivy/core/i18n/locale';
import {
  decimalSeparator,
  formatAmount,
  formatDecimal,
  formatDigits,
  formatFixed,
  groupingSeparator,
  shortenAmount,
  shouldShortAmount,
} from './format';

const US = Locale.US;
afterEach(() => Locale.setDefault(Locale.US));

describe('DecimalFormat', () => {
  it('HALF_EVEN, grouping and the pattern digits', () => {
    expect(formatDecimal(1234.565, '#,##0.00', US)).toBe('1,234.56');
    expect(formatDecimal(0.125, '#,##0.00', US)).toBe('0.12');
    expect(formatDecimal(1234567.891, '###,###.##', US)).toBe('1,234,567.89');
    expect(formatDecimal(999.5, '###,###', US)).toBe('1,000');
    expect(formatDecimal(0.5, '.00', US)).toBe('.50');
    expect(formatDecimal(-5, '#,##0.00', US)).toBe('-5.00');
    expect(formatDecimal(-0.001, '#,##0.00', US)).toBe('-0.00');
    expect(formatDecimal(Number.NaN, '#,##0.00', US)).toBe('NaN');
    expect(formatDecimal(-Infinity, '#,##0.00', US)).toBe('-∞');
  });

  it('the locale separators', () => {
    expect(formatDecimal(1234.5, '#,##0.00', new Locale('de', 'DE'))).toBe('1.234,50');
    Locale.setDefault(new Locale('de', 'DE'));
    expect(decimalSeparator()).toBe(',');
    expect(groupingSeparator()).toBe('.');
  });
});

describe('String.format("%.Nf")', () => {
  it('rounds HALF_UP without grouping', () => {
    expect(formatFixed(1.005, 2, US)).toBe('1.01');
    expect(formatFixed(2.5, 0, US)).toBe('3');
    expect(formatFixed(1234567.25, 1, US)).toBe('1234567.3');
    expect(formatDigits(12.345, 2)).toBe('12.35');
  });
});

describe('amounts', () => {
  it('fiat (and blank / unknown codes): #,##0.00', () => {
    expect(formatAmount(1234.5, 'EUR')).toBe('1,234.50');
    expect(formatAmount(0.005, 'USD')).toBe('0.00');
    expect(formatAmount(-12, '')).toBe('-12.00');
    expect(formatAmount(7, 'XXX')).toBe('7.00');
  });

  it('crypto: up to 9 decimals, trailing zeros and a dangling separator dropped', () => {
    expect(formatAmount(0.00012, 'BTC')).toBe('0.00012');
    expect(formatAmount(1234, 'ETH')).toBe('1,234');
    expect(formatAmount(0, 'BTC')).toBe('0');
    expect(formatAmount(1.0000000001, 'BTC')).toBe('1');
  });

  it('shortened amounts from 100k on', () => {
    expect(shouldShortAmount(99_999.99)).toBe(false);
    expect(shouldShortAmount(-100_000)).toBe(true);
    expect(shortenAmount(1_250_000)).toBe('1.25m');
    expect(shortenAmount(2_000_000)).toBe('2m');
    expect(shortenAmount(150_000)).toBe('150k');
    expect(shortenAmount(1500.5)).toBe('1.50k');
    expect(shortenAmount(999.5)).toBe('999.5');
  });
});
