/**
 * Amount texts like Kotlin's `AmountFormatting.kt` / `java.text.DecimalFormat` / `String.format` (cases of the old
 * `java.text` port's tests; C2 checked every helper against the old code over 40 numbers × 10 locales).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { Locale } from '@fern/core/i18n/locale';
import {
  decimalSeparator,
  displaysAsZero,
  formatAmount,
  formatDecimal,
  formatDigits,
  formatFixed,
  groupingSeparator,
  shortenAmount,
  shouldShortAmount,
} from './format';
import { decimalPlaces } from './currency';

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

describe('currency decimals (ISO 4217 minor units)', () => {
  it('0-decimal currencies show no decimals; data with decimals shows rounded HALF_EVEN', () => {
    expect(formatAmount(1234.5, 'JPY')).toBe('1,234');
    expect(formatAmount(1235.5, 'JPY')).toBe('1,236');
    expect(formatAmount(0.4, 'KRW')).toBe('0');
    expect(formatAmount(-0.4, 'VND')).toBe('0');
    expect(formatAmount(-1500.7, 'JPY')).toBe('-1,501');
    expect(displaysAsZero(0.4, 'JPY')).toBe(true);
    expect(displaysAsZero(0.004, 'KWD')).toBe(false);
  });

  it('3-decimal currencies, 2 for the rest, crypto unchanged', () => {
    expect(formatAmount(1234.5, 'KWD')).toBe('1,234.500');
    expect(formatAmount(0.0005, 'BHD')).toBe('0.000');
    expect(formatAmount(12.3456, 'TND')).toBe('12.346');
    expect(formatAmount(1234.5, 'EUR')).toBe('1,234.50');
    expect(formatAmount(0.00012, 'BTC')).toBe('0.00012');
    Locale.setDefault(new Locale('de', 'DE'));
    expect(formatAmount(1234.5, 'KWD')).toBe('1.234,500');
    expect(formatAmount(1234.5, 'JPY')).toBe('1.234');
  });

  it('decimalPlaces: the table, crypto 18, unknown 2', () => {
    expect(['JPY', 'KRW', 'VND', 'ISK', 'CLP'].map(decimalPlaces)).toEqual([0, 0, 0, 0, 0]);
    expect(['KWD', 'BHD', 'JOD', 'OMR', 'TND', 'LYD', 'IQD'].map(decimalPlaces)).toEqual([3, 3, 3, 3, 3, 3, 3]);
    expect(['USD', 'EUR', 'BGN'].map(decimalPlaces)).toEqual([2, 2, 2]);
    expect(decimalPlaces('BTC')).toBe(18);
    expect(decimalPlaces('')).toBe(2);
    // codes are normalized (legacy rows: lower-case / padded)
    expect(decimalPlaces('jpy')).toBe(0);
    expect(decimalPlaces(' kwd ')).toBe(3);
    expect(decimalPlaces('btc')).toBe(18);
    expect(formatAmount(1234.5, ' jpy ')).toBe('1,234');
    expect(formatAmount(0.00012, 'btc')).toBe('0.00012');
  });
});

describe('amount edge cases', () => {
  it('no negative zero: -0 and tiny negatives that round to zero show as 0 (fiat, crypto, %.2f)', () => {
    expect(formatAmount(-0, 'USD')).toBe('0.00');
    expect(formatAmount(-0.001, 'USD')).toBe('0.00');
    expect(formatAmount(-0.005, 'EUR')).toBe('0.00');
    expect(formatAmount(-1e-10, 'BTC')).toBe('0');
    expect(formatAmount(-0.004, 'BTC')).toBe('-0.004');
    expect(formatAmount(-0.006, 'USD')).toBe('-0.01');
    expect(formatDigits(-0, 2)).toBe('0.00');
    expect(formatDigits(-0.001, 2)).toBe('0.00');
    expect(formatDigits(-0.005, 2)).toBe('-0.01');
    Locale.setDefault(new Locale('de', 'DE'));
    expect(formatAmount(-0.001, 'EUR')).toBe('0,00');
  });

  it('displaysAsZero: what a cashflow line hides', () => {
    expect(displaysAsZero(0, 'USD')).toBe(true);
    expect(displaysAsZero(5.5e-17, 'USD')).toBe(true);
    expect(displaysAsZero(-0.004, 'USD')).toBe(true);
    expect(displaysAsZero(0.005, 'USD')).toBe(true);
    expect(displaysAsZero(0.006, 'USD')).toBe(false);
    expect(displaysAsZero(0.004, 'BTC')).toBe(false);
  });

  it('tiny, huge and odd-decimal currencies', () => {
    expect(formatAmount(0.001, 'USD')).toBe('0.00');
    expect(formatAmount(0.015, 'USD')).toBe('0.02');
    expect(formatAmount(1e12, 'USD')).toBe('1,000,000,000,000.00');
    expect(formatAmount(1e15, 'USD')).toBe('1,000,000,000,000,000.00');
    expect(formatAmount(Number.MAX_SAFE_INTEGER, 'USD')).toBe('9,007,199,254,740,991.00');
    expect(formatAmount(1e-7, 'BTC')).toBe('0.0000001');
    expect(formatAmount(0.12345678, 'BTC')).toBe('0.12345678');
    // each currency's own decimals (user decision 2026-10-25; Kotlin printed "1,500.00" / "1.23")
    expect(formatAmount(1500, 'JPY')).toBe('1,500');
    expect(formatAmount(1.2345, 'KWD')).toBe('1.234');
    expect(formatAmount(5, 'NOT_A_CODE')).toBe('5.00');
  });

  it('shortening boundaries: a value that rounds up to 1000k is 1m', () => {
    expect(shortenAmount(100_000)).toBe('100k');
    expect(shortenAmount(999_994.9)).toBe('999.99k');
    expect(shortenAmount(999_995)).toBe('1m');
    expect(shortenAmount(999_999)).toBe('1m');
    expect(shortenAmount(1_000_000)).toBe('1m');
    expect(shortenAmount(1_004_999)).toBe('1m');
    expect(shortenAmount(1_995_000)).toBe('2m');
    expect(shortenAmount(1_250_000)).toBe('1.25m');
    expect(shortenAmount(-999_999)).toBe('-1m');
  });

  it('shortening beyond the Int range keeps the value', () => {
    expect(shortenAmount(2.5e15)).toBe('2500000000m');
    expect(shortenAmount(1e16)).toBe('10000000000m');
  });
});
