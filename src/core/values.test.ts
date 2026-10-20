/**
 * The value rules of the old domain value classes (Kotlin `NotBlankTrimmedStringTest`, `IconIdTest`,
 * `AssetCodeTest`, `PositiveDoubleTest`), on the plain functions that replaced them.
 */
import { describe, expect, it } from 'vitest';
import { currencyCode, isPositiveNumber } from './money/currency';
import { iconAsset, notBlankTrimmed } from './values';

describe('value rules', () => {
  it('NotBlankTrimmedString: blank fails, the text is trimmed', () => {
    for (const blank of ['', ' ', '  ']) expect(notBlankTrimmed(blank)).toBeNull();
    expect(notBlankTrimmed(' abc ')).toBe('abc');
  });

  it('IconAsset: blank or with a space fails, lower-cased and trimmed', () => {
    for (const blank of ['', ' ', '   ']) expect(iconAsset(blank)).toBeNull();
    expect(iconAsset('icon 1')).toBeNull();
    expect(iconAsset(' iCoN ')).toBe('icon');
  });

  it('AssetCode: blank fails, upper-cased and trimmed', () => {
    for (const blank of ['', ' ', '   ']) expect(currencyCode(blank)).toBeNull();
    expect(currencyCode(' usd ')).toBe('USD');
  });

  it('PositiveDouble: > 0 and finite', () => {
    expect(isPositiveNumber(0.0)).toBe(false);
    expect(isPositiveNumber(-1.0)).toBe(false);
    expect(isPositiveNumber(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isPositiveNumber(Number.NEGATIVE_INFINITY)).toBe(false);
    expect(isPositiveNumber(Number.NaN)).toBe(false);
    expect(isPositiveNumber(42.0)).toBe(true);
  });
});
