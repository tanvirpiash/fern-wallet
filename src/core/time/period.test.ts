import { Instant, LocalDateTime, LocalTime, ZoneOffset } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import { resetClock, setClock } from './clock';
import { setUses24HourClock } from './format';
import {
  currentMonthPeriod,
  FromToTimeRange,
  incrementMonthPeriod,
  isValid,
  LastNTimeRange,
  Month,
  rangeToDisplay,
  TimePeriod,
  toDisplayLong,
  toDisplayShort,
  toRange,
} from './period';

const ZONE = ZoneOffset.ofHours(2);
const local = (y: number, m: number, d: number, h = 0, min = 0, s = 0): Instant =>
  LocalDateTime.of(y, m, d, h, min, s).toInstant(ZONE);
const month = (m: number, year: number | null = 2024): TimePeriod =>
  TimePeriod({ month: Month.fromMonthValue(m), year });

describe('period', () => {
  beforeEach(() => {
    // today: 2024-11-10 (UTC and local), app zone UTC+2
    setClock({ now: Instant.parse('2024-11-10T12:00:00Z'), zone: ZONE });
  });
  afterEach(() => {
    resetClock();
    setUses24HourClock(null);
  });

  describe('currentMonthPeriod (Kotlin examples)', () => {
    it.each([
      [1, 11, 2024],
      [10, 11, 2024],
      [11, 10, 2024],
      [31, 10, 2024],
    ])('start day %i on Nov 10 → month %i of %i', (startDay, monthValue, year) => {
      const period = currentMonthPeriod(startDay);
      expect([period.month?.monthValue, period.year, period.fromToRange, period.lastNRange]).toEqual([
        monthValue,
        year,
        null,
        null,
      ]);
    });

    it('uses the date in the app zone (late evening at UTC−5 is still November there; Kotlin: the UTC date)', () => {
      setClock({ now: Instant.parse('2024-12-01T02:00:00Z'), zone: ZoneOffset.ofHours(-5) });
      expect(currentMonthPeriod(1).month?.monthValue).toBe(11);
    });
  });

  it('isValid needs a month, a range or a last-N range', () => {
    expect(isValid(TimePeriod())).toBe(false);
    expect(isValid(month(1))).toBe(true);
    expect(isValid(TimePeriod({ fromToRange: FromToTimeRange({ from: null, to: null }) }))).toBe(true);
    expect(isValid(TimePeriod({ lastNRange: LastNTimeRange({ periodN: 2, periodType: IntervalType.WEEK }) }))).toBe(
      true,
    );
  });

  it('incrementMonthPeriod crosses years', () => {
    const next = incrementMonthPeriod(Month.fromMonthValue(12), 1, 2020);
    expect([next.month?.monthValue, next.year]).toEqual([1, 2021]);
    const previous = incrementMonthPeriod(Month.fromMonthValue(1), -1, 2021);
    expect([previous.month?.monthValue, previous.year]).toEqual([12, 2020]);
  });

  describe('toRange', () => {
    it('a month starting on the 1st: local start of the 1st to the end of the last day', () => {
      expect(toRange(month(2), 1)).toEqual(
        FromToTimeRange({
          from: local(2024, 2, 1),
          to: LocalDateTime.of(2024, 2, 29, 0, 0).with(LocalTime.MAX).toInstant(ZONE),
        }),
      );
    });

    it('a custom start day: from that day to the end of the day before it next month', () => {
      expect(toRange(month(10), 14)).toEqual(
        FromToTimeRange({ from: local(2024, 10, 14), to: local(2024, 11, 14).minusNanos(1) }),
      );
    });

    it('a start day beyond the month length clamps to its last day', () => {
      expect(toRange(month(2), 31)).toEqual(
        FromToTimeRange({ from: local(2024, 2, 29), to: local(2024, 3, 31).minusNanos(1) }),
      );
    });

    it('a month without a year is in the current year', () => {
      expect(toRange(month(3, null), 1).from).toEqual(local(2024, 3, 1));
    });

    it('a from/to range is itself; last N runs from now − N to the end of today; nothing is the current month', () => {
      const range = FromToTimeRange({ from: local(2024, 1, 1), to: null });
      expect(toRange(TimePeriod({ fromToRange: range }), 5)).toBe(range);
      // a transaction later today is in "the last 2 weeks" (Kotlin ended at now)
      expect(
        toRange(TimePeriod({ lastNRange: LastNTimeRange({ periodN: 2, periodType: IntervalType.WEEK }) }), 1),
      ).toEqual(
        FromToTimeRange({ from: Instant.parse('2024-10-27T12:00:00Z'), to: local(2024, 11, 11).minusNanos(1) }),
      );
      expect(toRange(TimePeriod(), 1).from).toEqual(local(2024, 11, 1));
    });
  });

  describe('texts', () => {
    it('a month starting on the 1st: its name, with the year when it is not this year', () => {
      expect(toDisplayShort(month(3), 1)).toBe('March');
      expect(toDisplayShort(month(3, 2021), 1)).toBe('Mar, 2021');
      expect(toDisplayLong(month(3, 2021), 1)).toBe('Mar, 2021');
    });

    it('a custom start day shows the range', () => {
      expect(toDisplayShort(month(10), 14)).toBe('Oct 14 - Nov 13');
      expect(toDisplayLong(month(10), 14)).toBe('Oct 14 - Nov 13');
    });

    it('ranges and last N', () => {
      expect(rangeToDisplay(FromToTimeRange({ from: local(2023, 1, 5), to: null }))).toBe('From Jan 5 2023');
      expect(rangeToDisplay(FromToTimeRange({ from: null, to: local(2024, 2, 1) }))).toBe('To Feb 1');
      expect(rangeToDisplay(FromToTimeRange({ from: null, to: null }))).toBe('Range');
      const lastN = TimePeriod({ lastNRange: LastNTimeRange({ periodN: 3, periodType: IntervalType.WEEK }) });
      expect(toDisplayShort(lastN, 1)).toBe('Last 3 weeks');
      expect(toDisplayLong(lastN, 1)).toBe('the last 3 weeks');
      expect(toDisplayShort(TimePeriod(), 1)).toBe('Custom');
      expect(toDisplayLong(TimePeriod(), 1)).toBe('Nov 1 - Nov 30');
    });
  });
});
