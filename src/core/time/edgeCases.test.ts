/**
 * Date / time edge cases of the core time module (one-zone rule, `./clock`): DST gaps and overlaps, month and year
 * boundaries, leap days, the "start day of month" setting, odd offsets (+5:30, +5:45, +8:45, +14, −12), extreme
 * instants, relative day texts at 00:00 / 23:59 and the picker encodings.
 */
import { Instant, LocalDate, LocalDateTime, LocalTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initSelectedPeriod, resetAppContext, setSelectedPeriod, updateTimeZone, useAppContext } from '../appContext';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import {
  INSTANT_MAX_SAFE,
  INSTANT_MIN_SAFE,
  resetClock,
  setClock,
  setPinnedZoneId,
  toLocalDate,
  toLocalDateTime,
  toUTC,
  zone,
} from './clock';
import { formatDateTime, formatInstant, setUses24HourClock } from './format';
import {
  allTimeFromToRange,
  currentMonthPeriod,
  FromToTimeRange,
  incrementDate,
  incrementMonthPeriod,
  isAllTime,
  Month,
  rangeWithFromDay,
  rangeWithToDay,
  TimePeriod,
  toDisplayShort,
  toRange,
} from './period';
import { decodeDay, decodeTime, encodeDay, encodeTime } from './pickers';

const LA = ZoneId.of('America/Los_Angeles');
const ODD_ZONES = [
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Australia/Eucla',
  'Pacific/Kiritimati',
  'Etc/GMT+12',
  'America/Los_Angeles',
  'Asia/Dhaka',
  'UTC',
].map((id) => [id, ZoneId.of(id)] as const);

const at = (local: LocalDateTime, z: ZoneId): void => setClock({ now: local.atZone(z).toInstant(), zone: z });

afterEach(() => {
  resetClock();
  setUses24HourClock(null);
});

describe('DST in America/Los_Angeles', () => {
  it('a picked time in the spring-forward gap (2024-03-10 02:30) becomes 03:30 PDT, shown on the same day', () => {
    setClock({ zone: LA });
    const instant = toUTC(LocalDateTime.of(2024, 3, 10, 2, 30));
    expect(instant.toString()).toBe('2024-03-10T10:30:00Z');
    expect(toLocalDateTime(instant).toString()).toBe('2024-03-10T03:30');
    expect(toLocalDate(instant).toString()).toBe('2024-03-10');
  });

  it('a picked time in the fall-back overlap (2024-11-03 01:30) is the earlier one (PDT), times sort correctly', () => {
    setClock({ zone: LA });
    const picked = toUTC(LocalDateTime.of(2024, 11, 3, 1, 30));
    expect(picked.toString()).toBe('2024-11-03T08:30:00Z');
    const second = Instant.parse('2024-11-03T09:30:00Z'); // 01:30 PST
    expect(toLocalDateTime(second).toString()).toBe('2024-11-03T01:30');
    expect(picked.isBefore(second)).toBe(true);
    expect(toLocalDate(second).toString()).toBe('2024-11-03');
  });

  it('the month ranges of March / November hold the whole month in local time (no hour lost or doubled)', () => {
    at(LocalDateTime.of(2024, 3, 15, 12, 0), LA);
    const march = toRange(TimePeriod({ month: Month.fromMonthValue(3), year: 2024 }), 1);
    expect(toLocalDateTime(march.from!).toString()).toBe('2024-03-01T00:00');
    expect(toLocalDateTime(march.to!).toString()).toBe('2024-03-31T23:59:59.999999999');
    const november = toRange(TimePeriod({ month: Month.fromMonthValue(11), year: 2024 }), 1);
    expect(toLocalDateTime(november.from!).toString()).toBe('2024-11-01T00:00');
    expect(toLocalDateTime(november.to!).toString()).toBe('2024-11-30T23:59:59.999999999');
  });

  it('daily stepping over the gap keeps the wall clock (09:00 every day), weekly too', () => {
    setClock({ zone: LA });
    const start = toUTC(LocalDateTime.of(2024, 3, 9, 9, 0));
    const next = incrementDate(IntervalType.DAY, start, 1);
    expect(toLocalDateTime(next).toString()).toBe('2024-03-10T09:00');
    expect(next.epochSecond() - start.epochSecond()).toBe(23 * 3600);
    expect(toLocalDateTime(incrementDate(IntervalType.WEEK, start, 1)).toString()).toBe('2024-03-16T09:00');
  });
});

describe('"start day of month" periods', () => {
  const days = (from: LocalDate, to: LocalDate): LocalDate[] => {
    const out: LocalDate[] = [];
    for (let d = from; !d.isAfter(to); d = d.plusDays(1)) out.push(d);
    return out;
  };

  // every day of 2024 (leap) and of 2026 (not), every start day: the current period holds today
  it.each([1, 2, 15, 28, 29, 30, 31])('start day %i: the current month period holds today, every day', (start) => {
    const z = ZoneId.of('Asia/Dhaka');
    const misses: string[] = [];
    for (const day of [
      ...days(LocalDate.of(2024, 1, 1), LocalDate.of(2024, 12, 31)),
      ...days(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31)),
    ]) {
      at(day.atTime(12, 0), z);
      const range = toRange(currentMonthPeriod(start), start);
      const now = day.atTime(12, 0).atZone(z).toInstant();
      if (now.isBefore(range.from!) || now.isAfter(range.to!)) misses.push(day.toString());
    }
    expect(misses).toEqual([]);
  });

  it.each([1, 15, 29, 30, 31])('start day %i: consecutive month periods leave no gap and do not overlap', (start) => {
    const z = ZoneId.of('Asia/Kolkata');
    at(LocalDateTime.of(2024, 6, 15, 12, 0), z);
    let period = TimePeriod({ month: Month.fromMonthValue(11), year: 2023 });
    for (let i = 0; i < 16; i++) {
      const next = incrementMonthPeriod(period.month!, 1, period.year!);
      const a = toRange(period, start);
      const b = toRange(next, start);
      // the next period starts right after this one ends (at most 1 ns later)
      expect(
        a.to!.plusNanos(1).equals(b.from!),
        `${toDisplayShort(period, start)} → ${toDisplayShort(next, start)}`,
      ).toBe(true);
      period = next;
    }
  });

  it('a transaction at 23:59:59.500 on the last day of a start-day-15 period is in that period', () => {
    const z = ZoneId.of('Asia/Dhaka');
    at(LocalDateTime.of(2024, 6, 20, 12, 0), z);
    const june = toRange(TimePeriod({ month: Month.fromMonthValue(6), year: 2024 }), 15);
    const lastMoment = LocalDateTime.of(2024, 7, 14, 23, 59, 59, 500_000_000).atZone(z).toInstant();
    expect(lastMoment.isAfter(june.to!)).toBe(false);
  });

  it('start day 31: Feb 28 (non-leap) is in the February period Feb 28 – Mar 30', () => {
    at(LocalDateTime.of(2026, 2, 28, 10, 0), ZoneOffset.UTC);
    const period = currentMonthPeriod(31);
    expect([period.month?.monthValue, period.year]).toEqual([2, 2026]);
    expect(toDisplayShort(period, 31)).toBe('Feb 28 - Mar 30');
  });

  it('month arrows cross year ends (Dec 2026 → Jan 2027, Jan 2024 ← Dec 2023), on any day of month', () => {
    for (const today of [LocalDate.of(2026, 1, 31), LocalDate.of(2024, 2, 29), LocalDate.of(2026, 12, 31)]) {
      at(today.atTime(12, 0), ZoneOffset.UTC);
      const next = incrementMonthPeriod(Month.fromMonthValue(12), 1, 2026);
      expect([next.month?.monthValue, next.year]).toEqual([1, 2027]);
      const prev = incrementMonthPeriod(Month.fromMonthValue(1), -1, 2024);
      expect([prev.month?.monthValue, prev.year]).toEqual([12, 2023]);
      const feb = incrementMonthPeriod(Month.fromMonthValue(1), 1, 2024);
      expect([feb.month?.monthValue, feb.year]).toEqual([2, 2024]);
    }
  });
});

describe('the custom range of the period chooser', () => {
  it('"to" alone covers the whole picked day (a transaction that evening is in range)', () => {
    setClock({ zone: ZoneId.of('Asia/Dhaka') });
    const range = rangeWithToDay(null, LocalDate.of(2024, 3, 5))!;
    expect(range.from).toBeNull();
    expect(toLocalDateTime(range.to!).toString()).toBe('2024-03-05T23:59:59.999999999');
  });

  it('"to" after "from" covers the whole day too; "from" starts at 00:00', () => {
    setClock({ zone: LA });
    const from = rangeWithFromDay(null, LocalDate.of(2024, 3, 1))!;
    expect(toLocalDateTime(from.from!).toString()).toBe('2024-03-01T00:00');
    const both = rangeWithToDay(from, LocalDate.of(2024, 3, 10))!;
    expect(toLocalDateTime(both.from!).toString()).toBe('2024-03-01T00:00');
    expect(toLocalDateTime(both.to!).toString()).toBe('2024-03-10T23:59:59.999999999');
  });

  it('"All time" is marked: a picked "To" today or later is not taken for it; picking a day on it ends it', () => {
    setClock({ now: Instant.parse('2024-03-05T06:00:00Z'), zone: ZoneId.of('Asia/Dhaka') });
    const allTime = allTimeFromToRange();
    expect([allTime.from, allTime.to?.toString(), isAllTime(allTime)]).toEqual([null, '2024-03-06T06:00:00Z', true]);
    expect(isAllTime(rangeWithToDay(null, LocalDate.of(2024, 3, 5)))).toBe(false);
    expect(isAllTime(rangeWithToDay(null, LocalDate.of(2030, 1, 1)))).toBe(false);
    expect(isAllTime(rangeWithToDay(allTime, LocalDate.of(2024, 3, 9)))).toBe(false);
    expect(isAllTime(rangeWithFromDay(allTime, LocalDate.of(2024, 3, 1)))).toBe(false);
    expect(isAllTime(null)).toBe(false);
  });

  it('clearing both ends clears the range', () => {
    expect(rangeWithFromDay(FromToTimeRange({ from: Instant.EPOCH, to: null }), null)).toBeNull();
    expect(rangeWithToDay(FromToTimeRange({ from: null, to: Instant.EPOCH }), null)).toBeNull();
  });
});

describe('odd offsets', () => {
  it.each(ODD_ZONES)('%s: 00:00 and 23:59 local are on the same local day; the day round-trips', (_id, z) => {
    setClock({ zone: z });
    for (const day of [LocalDate.of(2024, 2, 29), LocalDate.of(2024, 12, 31), LocalDate.of(2025, 1, 1)]) {
      expect(toLocalDate(toUTC(day.atStartOfDay()))).toEqual(day);
      expect(toLocalDate(toUTC(day.atTime(23, 59)))).toEqual(day);
      expect(decodeDay(encodeDay(toLocalDate(toUTC(day.atTime(23, 59)))))).toEqual(day);
    }
  });

  it.each(ODD_ZONES)('%s: Today / Yesterday / Tomorrow at 00:00 and 23:59 local', (_id, z) => {
    for (const now of [LocalDateTime.of(2024, 12, 31, 0, 0), LocalDateTime.of(2024, 12, 31, 23, 59)]) {
      at(now, z);
      const text = (local: LocalDateTime) => formatInstant(toUTC(local), { weekDay: true });
      expect(text(LocalDateTime.of(2024, 12, 31, 0, 0))).toBe('Today, Dec 31');
      expect(text(LocalDateTime.of(2024, 12, 31, 23, 59))).toBe('Today, Dec 31');
      expect(text(LocalDateTime.of(2024, 12, 30, 23, 59))).toBe('Yesterday, Dec 30');
      expect(text(LocalDateTime.of(2025, 1, 1, 0, 0))).toBe('Tomorrow, Jan 1 2025');
    }
  });
});

describe('extreme dates', () => {
  it('1970, 2100 and the "all time" bounds convert and format without throwing', () => {
    setClock({ now: Instant.parse('2026-10-25T12:00:00Z'), zone: ZoneId.of('Asia/Kathmandu') });
    expect(formatInstant(Instant.EPOCH, { weekDay: false })).toBe('Jan 1 1970');
    expect(formatInstant(Instant.parse('2100-12-31T20:00:00Z'), { weekDay: true, time: true })).toMatch(
      /^Sat, Jan 1 2101 /,
    );
    expect(() => formatInstant(INSTANT_MIN_SAFE, { weekDay: true, time: true })).not.toThrow();
    expect(() => formatInstant(INSTANT_MAX_SAFE, { weekDay: true, time: true })).not.toThrow();
    expect(toLocalDate(INSTANT_MIN_SAFE).isBefore(LocalDate.of(-200000, 1, 1))).toBe(true);
    expect(toLocalDate(INSTANT_MAX_SAFE).isAfter(LocalDate.of(200000, 1, 1))).toBe(true);
  });

  it('the picker encodings round-trip before 1970 and far ahead (incl. leap days)', () => {
    for (const day of [
      LocalDate.of(1900, 2, 28),
      LocalDate.of(1969, 12, 31),
      LocalDate.of(1970, 1, 1),
      LocalDate.of(2000, 2, 29),
      LocalDate.of(2100, 2, 28),
      LocalDate.of(2100, 3, 1),
    ]) {
      expect(decodeDay(encodeDay(day))).toEqual(day);
      // the dialog hands back the day at another time of that UTC day
      expect(decodeDay(new Date(encodeDay(day).getTime() + 23 * 3600_000 + 59 * 60_000))).toEqual(day);
    }
    for (const time of [LocalTime.MIDNIGHT, LocalTime.of(23, 59), LocalTime.of(12, 0), LocalTime.of(0, 1)]) {
      expect(decodeTime(encodeTime(time))).toEqual(time);
      // the time dialog keeps the value's (any) UTC day, even before 1970
      expect(decodeTime(new Date(encodeTime(time).getTime() - 5 * 86_400_000))).toEqual(time);
    }
  });
});

describe('12 / 24 h', () => {
  it('midnight and noon', () => {
    setClock({ now: Instant.parse('2024-06-01T12:00:00Z'), zone: ZoneOffset.UTC });
    setUses24HourClock(false);
    expect(formatDateTime(LocalDateTime.of(2024, 6, 1, 0, 0), { weekDay: false, time: true })).toBe('Jun 1 12:00 AM');
    expect(formatDateTime(LocalDateTime.of(2024, 6, 1, 12, 0), { weekDay: false, time: true })).toBe('Jun 1 12:00 PM');
    setUses24HourClock(true);
    expect(formatDateTime(LocalDateTime.of(2024, 6, 1, 0, 0), { weekDay: false, time: true })).toBe('Jun 1 00:00');
    expect(zone()).toEqual(ZoneOffset.UTC);
  });
});

describe('switching the time zone setting', () => {
  afterEach(() => {
    setPinnedZoneId(null);
    resetAppContext();
    vi.restoreAllMocks();
  });

  it('a current-month selection follows "today" into the new zone (LA Mar 31 14:00 → Dhaka Apr 1 03:00)', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LA);
    setClock({ now: Instant.parse('2024-03-31T21:00:00Z') });
    expect(initSelectedPeriod(1).month?.monthValue).toBe(3);
    updateTimeZone('Asia/Dhaka');
    expect(zone().id()).toBe('Asia/Dhaka');
    const { selectedPeriod } = useAppContext.getState();
    expect([selectedPeriod.month?.monthValue, selectedPeriod.year]).toEqual([4, 2024]);
    // and back to the device: March again
    updateTimeZone(null);
    expect(useAppContext.getState().selectedPeriod.month?.monthValue).toBe(3);
  });

  it('an older month or a custom range stays selected; an unknown id follows the device', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LA);
    setClock({ now: Instant.parse('2024-12-31T21:00:00Z') });
    initSelectedPeriod(1);
    const older = TimePeriod({ month: Month.fromMonthValue(11), year: 2024 });
    setSelectedPeriod(older);
    updateTimeZone('Pacific/Kiritimati');
    expect(useAppContext.getState().selectedPeriod).toBe(older);
    const custom = TimePeriod({ fromToRange: FromToTimeRange({ from: Instant.EPOCH, to: null }) });
    setSelectedPeriod(custom);
    updateTimeZone('Not/AZone');
    expect(zone()).toBe(LA);
    expect(useAppContext.getState().selectedPeriod).toBe(custom);
  });

  it('the same transaction moves to another day in another zone, its stored instant does not', () => {
    const instant = Instant.parse('2024-03-31T21:00:00Z');
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LA);
    setClock({ now: instant });
    expect(toLocalDateTime(instant).toString()).toBe('2024-03-31T14:00');
    setPinnedZoneId('Asia/Kathmandu');
    expect(toLocalDateTime(instant).toString()).toBe('2024-04-01T02:45');
    setPinnedZoneId('Australia/Eucla');
    expect(toLocalDateTime(instant).toString()).toBe('2024-04-01T05:45');
  });
});
