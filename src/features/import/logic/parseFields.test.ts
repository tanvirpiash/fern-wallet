import { describe, expect, it } from 'vitest';
import { normalizeNumberText, parseAmount } from './parseFields';

describe('CSV amount parsing (manual mapping)', () => {
  const amount = (text: string, multiplier = 1): number | null => parseAmount(text, multiplier);

  it('US / English formats', () => {
    expect(amount('12')).toBe(12);
    expect(amount('12.5')).toBe(12.5);
    expect(amount('1,234.56')).toBe(1234.56);
    expect(amount('1,234,567.89')).toBe(1234567.89);
    expect(amount('1,234')).toBe(1234);
    expect(amount('1.234')).toBe(1.234);
    expect(amount('.5')).toBe(0.5);
  });

  it('European formats: decimal comma, dot / space / apostrophe grouping', () => {
    expect(amount('12,50')).toBe(12.5);
    expect(amount('-12,5')).toBe(12.5);
    expect(amount('1.234,56')).toBe(1234.56);
    expect(amount('1.234.567,89')).toBe(1234567.89);
    expect(amount('1.234.567')).toBe(1234567);
    expect(amount('1 234,56')).toBe(1234.56);
    expect(amount('1 234,56')).toBe(1234.56);
    expect(amount('1 234,56')).toBe(1234.56);
    expect(amount("1'234.50")).toBe(1234.5);
    expect(amount('0,123')).toBe(0.123);
    expect(amount('0,12345678')).toBe(0.12345678);
  });

  it('signs, parentheses, currency symbols and codes, surrounding spaces', () => {
    expect(amount('-12')).toBe(12);
    expect(amount('(12.00)')).toBe(12);
    expect(amount('$12.00')).toBe(12);
    expect(amount('€ 12.00')).toBe(12);
    expect(amount('12.00 €')).toBe(12);
    expect(amount('USD 1,234.56')).toBe(1234.56);
    expect(amount('-1.234,56 EUR')).toBe(1234.56);
    expect(amount(' 12.50 ')).toBe(12.5);
    // BudgetBakers after normalizeCsv: "-12,50" → "-12 50"
    expect(amount('-12 50')).toBe(12.5);
  });

  it('empty or no digits → null; multipliers', () => {
    expect(amount('')).toBeNull();
    expect(amount('   ')).toBeNull();
    expect(amount('abc')).toBeNull();
    expect(amount('12,50', 100)).toBe(1250);
    expect(amount('1250', -100)).toBe(12.5);
    // decimal shifts, not binary products (0.07 × 100 = 7.000000000000001, 3 × 0.1 = 0.30000000000000004)
    expect(amount('0.07', 100)).toBe(7);
    expect(amount('3', -10)).toBe(0.3);
    expect(amount('1234', -1000)).toBe(1.234);
    expect(amount('1,5', 10_000)).toBe(15000);
  });

  it('Indian grouping', () => {
    expect(amount('1,00,000.50')).toBe(100000.5);
    expect(amount('1,00,000')).toBe(100000);
  });
});

describe('normalizeNumberText (app export amounts)', () => {
  it('canonical decimal text or null', () => {
    expect(normalizeNumberText('1,500.00')).toBe('1500.00');
    expect(normalizeNumberText('-12,5')).toBe('-12.5');
    expect(normalizeNumberText('-12 50')).toBe('-12.50');
    expect(normalizeNumberText('2000')).toBe('2000');
    expect(normalizeNumberText('1.234,56')).toBe('1234.56');
    expect(normalizeNumberText('50,000.00')).toBe('50000.00');
    expect(normalizeNumberText('1,000,000,000,000,000,000,000,000.00')).toBe('1000000000000000000000000.00');
    expect(normalizeNumberText('+7')).toBe('+7');
    expect(normalizeNumberText('')).toBeNull();
    expect(normalizeNumberText('12 USD')).toBeNull();
    expect(normalizeNumberText('1-2')).toBeNull();
  });
});
