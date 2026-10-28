import { afterEach, describe, expect, it } from 'vitest';
import { Locale } from '@fern/core/i18n/locale';
import { currencyInfo, defaultCurrency, defaultFiatCurrencyCode } from './currency';

describe('default currency', () => {
  const before = Locale.getDefault();
  afterEach(() => Locale.setDefault(before));

  it("is the device region's currency, also for a region the table doesn't list (it got USD)", () => {
    Locale.setDefault(new Locale('en', 'ET', 'ETB'));
    expect(defaultFiatCurrencyCode()).toBe('ETB');
    expect(defaultCurrency().code).toBe('ETB');
    expect(currencyInfo('ETB')?.code).toBe('ETB');
  });

  it('falls back to the region table, then USD, when the device gives no (valid) currency', () => {
    Locale.setDefault(new Locale('en', 'JP', null));
    expect(defaultFiatCurrencyCode()).toBe('JPY');
    Locale.setDefault(new Locale('en', 'ET', 'XX'));
    expect(defaultFiatCurrencyCode()).toBe('USD');
  });
});
