import { Instant, LocalDateTime, ZoneId } from '@js-joda/core';
import { afterEach, describe, expect, it } from 'vitest';
import { Locale } from '@fern/core/i18n/locale';
import { resetClock, setClock } from '@fern/core/time/clock';
import {
  flexibleDigits,
  inferDayMonthOrder,
  localeDayMonthOrder,
  orderedPatterns,
  parseCsvDate,
  parseMoment,
} from './csvDates';

afterEach(() => resetClock());

describe('CSV dates', () => {
  it('infers the day / month order from the values (null when nothing tells or they disagree)', () => {
    expect(inferDayMonthOrder(['03/04/2024', '15/01/2023 10:00', null])).toBe('dayFirst');
    expect(inferDayMonthOrder(['03/04/2024', '01/15/2023'])).toBe('monthFirst');
    expect(inferDayMonthOrder(['1-2-24 9:05', '2-13-24'])).toBe('monthFirst');
    expect(inferDayMonthOrder(['03/04/2024', '2024-01-15', 'Jan 15, 2023'])).toBeNull();
    expect(inferDayMonthOrder(['15/01/2023', '01/15/2023'])).toBeNull();
  });

  it("falls back to the locale's order", () => {
    expect(localeDayMonthOrder(new Locale('en', 'US'))).toBe('monthFirst');
    expect(localeDayMonthOrder(new Locale('en', 'GB'))).toBe('dayFirst');
    expect(localeDayMonthOrder(new Locale('de', 'DE'))).toBe('dayFirst');
  });

  it('keeps the patterns of one order (year-first ones always)', () => {
    const patterns = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'd MMM yyyy', 'MMM d yyyy', 'yyyy-dd-MM'];
    expect(orderedPatterns(patterns, 'dayFirst')).toEqual(['dd/MM/yyyy', 'yyyy-MM-dd', 'd MMM yyyy', 'yyyy-dd-MM']);
    expect(orderedPatterns(patterns, 'monthFirst')).toEqual(['MM/dd/yyyy', 'yyyy-MM-dd', 'MMM d yyyy', 'yyyy-dd-MM']);
    expect(flexibleDigits('dd/MM/yyyy HH:mm')).toBe('d/M/yyyy HH:mm');
    expect(flexibleDigits('dd MMM yyyy')).toBe('d MMM yyyy');
  });

  it('parses strictly: impossible days throw; dates without time are noon; 2-digit years in the nearest century', () => {
    setClock({ now: Instant.parse('2026-10-25T12:00:00Z'), zone: ZoneId.of('Asia/Dhaka') });
    expect(parseCsvDate('29/02/2024', 'dd/MM/yyyy').toString()).toBe('2024-02-29T12:00');
    expect(() => parseCsvDate('29/02/2023', 'dd/MM/yyyy')).toThrow();
    expect(() => parseCsvDate('31/04/2024 10:00', 'dd/MM/yyyy HH:mm')).toThrow();
    expect(parseCsvDate('1/2/2024 9:05', 'd/M/yyyy H:mm').toString()).toBe('2024-02-01T09:05');
    expect(parseCsvDate('01/02/2024', 'd/M/yyyy').toString()).toBe('2024-02-01T12:00');
    expect(parseCsvDate('31-12-99 10:00', 'dd-MM-yy HH:mm').toString()).toBe('1999-12-31T10:00');
    expect(parseCsvDate('3/5/2023 3:04 PM', 'M/d/yyyy h:mm a').toString()).toBe('2023-03-05T15:04');
    expect(parseCsvDate('5 Mar 2024', 'd MMM yyyy')).toEqual(LocalDateTime.of(2024, 3, 5, 12, 0));
  });

  it('a timestamp with an offset is that moment', () => {
    expect(parseMoment('2023-01-15T14:30:00+01:00')?.toString()).toBe('2023-01-15T13:30:00Z');
    expect(parseMoment('2023-01-15T14:30:00Z')?.toString()).toBe('2023-01-15T14:30:00Z');
    expect(parseMoment('2023-01-15T14:30:00')).toBeNull();
  });
});
