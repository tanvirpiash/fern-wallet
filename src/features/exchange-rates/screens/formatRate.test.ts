import { describe, expect, it } from 'vitest';
import { formatRate } from './ExchangeRatesSheets';

describe('formatRate', () => {
  it('big rates: up to 4 decimals, grouped', () => {
    expect(formatRate(1.95583)).toBe('1.9558');
    expect(formatRate(158.2)).toBe('158.2');
    expect(formatRate(12345.6789)).toBe('12,345.6789');
  });

  it('small rates keep 4 significant digits (JPY → BTC ≈ 6.3e-8 is not "0.00000006")', () => {
    expect(formatRate(0.0067)).toBe('0.0067');
    expect(formatRate(0.92293493)).toBe('0.92293493');
    expect(formatRate(0.000000063)).toBe('0.000000063');
    expect(formatRate(0.00000000012345)).toBe('0.000000000123');
    expect(formatRate(0)).toBe('0');
  });
});
