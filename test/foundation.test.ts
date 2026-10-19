import { describe, expect, it } from 'vitest';
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import { DecimalFormat, DecimalFormatSymbols, jFormat, jFormatLocale } from '@ivy/java/text';
import { DateTimeFormatter, LocalDateTime } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';
import { doubleToString, toDoubleOrNull } from '@ivy/kotlin/Kotlin';
import { kEquals } from '@ivy/kotlin/equals';
import { UUID } from '@ivy/kotlin/UUID';
import { Field, serializable } from '@ivy/kotlinx/serialization';

describe('kotlin stdlib', () => {
  it('Double.toString like Kotlin', () => {
    expect(doubleToString(1)).toBe('1.0');
    expect(doubleToString(100.5)).toBe('100.5');
    expect(doubleToString(1e-4)).toBe('1.0E-4');
    expect(doubleToString(12345678.9)).toBe('1.23456789E7');
  });
  it('toDoubleOrNull', () => {
    expect(toDoubleOrNull('1.5')).toBe(1.5);
    expect(toDoubleOrNull('1,5')).toBeNull();
    expect(toDoubleOrNull('')).toBeNull();
    expect(toDoubleOrNull(' 1')).toBeNull();
  });
  it('structural equality like data classes', () => {
    expect(kEquals({ a: 1, b: [1, 2] }, { a: 1, b: [1, 2] })).toBe(true);
    expect(kEquals({ a: 1 }, { a: 2 })).toBe(false);
  });
});

describe('java.math.BigDecimal (Kotlin operators)', () => {
  it('division keeps the dividend scale with HALF_EVEN', () => {
    expect(toBigDecimal(100.0).div(toBigDecimal(3.0)).toPlainString()).toBe('33.3');
    expect(toBigDecimal(1.0).div(toBigDecimal(8.0)).toPlainString()).toBe('0.1');
    expect(toBigDecimal(10.25).div(toBigDecimal(1.0)).toPlainString()).toBe('10.25');
  });
  it('add / multiply scales', () => {
    expect(toBigDecimal(1.5).plus(toBigDecimal(2.25)).toPlainString()).toBe('3.75');
    expect(toBigDecimal(1.5).times(toBigDecimal(2.25)).toPlainString()).toBe('3.375');
    expect(BigDecimal.ZERO.plus(toBigDecimal(2.0)).toDouble()).toBe(2);
  });
});

describe('java.text', () => {
  const us = new DecimalFormatSymbols(Locale.US);
  it('DecimalFormat uses HALF_EVEN and grouping', () => {
    expect(new DecimalFormat('#,##0.00', us).format(1234.565)).toBe('1,234.56');
    expect(new DecimalFormat('#,##0.00', us).format(0.125)).toBe('0.12');
    expect(new DecimalFormat('###,###.##', us).format(1234567.891)).toBe('1,234,567.89');
    expect(new DecimalFormat('###,###', us).format(999.5)).toBe('1,000');
    expect(new DecimalFormat('.00', us).format(0.5)).toBe('.50');
    expect(new DecimalFormat('#,##0.00', us).format(-5)).toBe('-5.00');
  });
  it('String.format', () => {
    expect(jFormatLocale(Locale.US, '%.2f', 1.005)).toBe('1.01');
    expect(jFormat('Total: %1$s %2$s', 'USD', '10')).toBe('Total: USD 10');
    expect(jFormat('%d%%', 5)).toBe('5%');
    expect(jFormat('%02d:%02d', 7, 5)).toBe('07:05');
  });
});

describe('java.time formatting', () => {
  it('formats text fields', () => {
    const dt = LocalDateTime.of(2024, 3, 5, 14, 7);
    expect(dt.format(DateTimeFormatter.ofPattern('dd MMM, yyyy HH:mm', Locale.US))).toBe('05 Mar, 2024 14:07');
    expect(dt.format(DateTimeFormatter.ofPattern('EEE, dd MMM', Locale.US))).toBe('Tue, 05 Mar');
    expect(dt.format(DateTimeFormatter.ofPattern('yyyyMMdd-HHmm'))).toBe('20240305-1407');
  });
});

describe('kotlinx serialization', () => {
  interface Acc {
    readonly name: string;
    readonly currency: string | null;
    readonly color: number;
    readonly orderNum: number;
    readonly includeInBalance: boolean;
    readonly isDeleted: boolean;
    readonly id: UUID;
  }
  const Acc = serializable<Acc>({
    name: Field.string(),
    currency: Field.string().nullable().default(null),
    color: Field.int(),
    orderNum: Field.double().default(0),
    includeInBalance: Field.boolean().default(true),
    isDeleted: Field.boolean().default(false),
    id: Field.uuid().default(() => UUID.randomUUID()),
  });

  it('omits default values like encodeDefaults=false', () => {
    const a = Acc.create({ name: 'Cash', color: -1, id: '0f8fad5b-d9cb-469f-a165-70867728950e' });
    expect(Acc.encode(a)).toEqual({ name: 'Cash', color: -1, id: '0f8fad5b-d9cb-469f-a165-70867728950e' });
  });
  it('decodes leniently and fills defaults, ignoring unknown keys', () => {
    const a = Acc.decode({
      name: 'Bank',
      color: '5',
      includeInBalance: 'false',
      extra: 1,
      id: '0F8FAD5B-D9CB-469F-A165-70867728950E',
    });
    expect(a).toEqual({
      name: 'Bank',
      currency: null,
      color: 5,
      orderNum: 0,
      includeInBalance: false,
      isDeleted: false,
      id: '0f8fad5b-d9cb-469f-a165-70867728950e',
    });
  });
  it('fails on missing required field', () => {
    expect(() => Acc.decode({ color: 1 })).toThrow();
  });
});

describe('BigDecimal(double) exactness', () => {
  it('matches Java new BigDecimal(double) + HALF_EVEN', async () => {
    const { BigDecimal: BD, RoundingMode } = await import('@ivy/java/math');
    expect(new BD(2.675).setScale(2, RoundingMode.HALF_EVEN).toDouble()).toBe(2.67);
    expect(new BD(0.125).setScale(2, RoundingMode.HALF_EVEN).toDouble()).toBe(0.12);
    expect(new BD(0.1).toPlainString()).toBe('0.1000000000000000055511151231257827021181583404541015625');
    expect(new BD(2.0).toPlainString()).toBe('2');
  });
});

describe('coroutines helpers', () => {
  it('tryCatch catches defects like catch (e: Exception)', async () => {
    const Effect = await import('effect/Effect');
    const { tryCatch, runCatchingEffect } = await import('@ivy/kotlin/coroutines');
    const boom = Effect.promise(() => Promise.reject(new Error('db down')));
    const r = await Effect.runPromise(tryCatch(boom, (e) => `caught: ${(e as Error).message}`));
    expect(r).toBe('caught: db down');
    const failed = await Effect.runPromise(runCatchingEffect(boom));
    expect(failed.isFailure).toBe(true);
    const ok = await Effect.runPromise(runCatchingEffect(Effect.succeed(5)));
    expect(ok.getOrNull()).toBe(5);
  });
});
