/** Kotlin string semantics the app relies on (cases of the old `kotlin.*` port's tests). */
import { describe, expect, it } from 'vitest';
import { doubleToString } from './doubleToString';
import { capitalizeLocal, capitalizeWords, isBlank, isNotNullOrBlank, toDoubleOrNull, toIntOrNull } from './text';

describe('Kotlin stdlib', () => {
  it('Double.toString', () => {
    expect(doubleToString(1)).toBe('1.0');
    expect(doubleToString(100.5)).toBe('100.5');
    expect(doubleToString(1e-4)).toBe('1.0E-4');
    expect(doubleToString(12345678.9)).toBe('1.23456789E7');
  });

  it('toDoubleOrNull / toIntOrNull', () => {
    expect(toDoubleOrNull('1.5')).toBe(1.5);
    expect(toDoubleOrNull('1,5')).toBeNull();
    expect(toDoubleOrNull('')).toBeNull();
    expect(toDoubleOrNull(' 1')).toBeNull();
    expect(toDoubleOrNull('.5')).toBe(0.5);
    expect(toDoubleOrNull('2d')).toBe(2);
    expect(toIntOrNull('2147483647')).toBe(2147483647);
    expect(toIntOrNull('2147483648')).toBeNull();
    expect(toIntOrNull('1.0')).toBeNull();
  });

  it('blank checks and capitalization', () => {
    expect(isBlank(null)).toBe(true);
    expect(isBlank(' \t')).toBe(true);
    expect(isNotNullOrBlank(' a ')).toBe(true);
    expect(capitalizeLocal('food')).toBe('Food');
    expect(capitalizeLocal('Food')).toBe('Food');
    expect(capitalizeLocal('1st')).toBe('1st');
    expect(capitalizeWords('coffee  to go')).toBe('Coffee  To Go');
  });
});
