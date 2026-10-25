/**
 * The one-zone rule (`./clock`): the "Time zone" setting and every day / month computation in the app zone, at
 * 00:30 and 23:30 local time (where UTC is often on another day) in several zones.
 */
import { Instant, LocalDate, LocalDateTime, LocalTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Locale } from '@ivy/core/i18n/locale';
import { initSelectedPeriod, resetAppContext, stepSelectedMonth, useAppContext } from '@ivy/core/appContext';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { IntervalType } from '@ivy/features/planned/data/plannedPaymentRules';
import { resetZoneScenario, ZONE_SCENARIOS } from '../../../test/timeZoneScenarios';
import {
  deviceZone,
  nowInstant,
  nowLocal,
  nowLocalTime,
  pinnedZone,
  resetClock,
  setClock,
  setPinnedZoneId,
  startOfToday,
  today,
  toLocalDate,
  toUTC,
  zone,
} from './clock';
import { closeDay, fileTimestampNow, formatInstant } from './format';
import {
  currentMonthPeriod,
  incrementDate,
  lastNFrom,
  LastNTimeRange,
  rangeIncludes,
  todayStartOfDay,
  toRange,
} from './period';

const LOS_ANGELES = ZoneId.of('America/Los_Angeles');

describe('the "Time zone" setting', () => {
  afterEach(resetZoneScenario);

  it('follows the device without a setting', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    expect(pinnedZone()).toBeNull();
    expect(zone()).toBe(LOS_ANGELES);
    expect(deviceZone()).toBe(LOS_ANGELES);
  });

  it('a pinned zone wins over the device; null follows the device again', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    setPinnedZoneId('Europe/Berlin');
    expect(prefs.getString(PrefKey.timeZone, null)).toBe('Europe/Berlin');
    expect(zone().id()).toBe('Europe/Berlin');
    expect(pinnedZone()?.id()).toBe('Europe/Berlin');
    setPinnedZoneId(null);
    expect(prefs.has(PrefKey.timeZone)).toBe(false);
    expect(zone()).toBe(LOS_ANGELES);
  });

  it('changing the setting changes zone() at once (and "today" with it)', () => {
    // 2024-03-10T20:00Z: still Mar 10 in Los Angeles, already Mar 11 in Dhaka
    setClock({ now: Instant.parse('2024-03-10T20:00:00Z') });
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    expect(today()).toEqual(LocalDate.of(2024, 3, 10));
    setPinnedZoneId('Asia/Dhaka');
    expect(today()).toEqual(LocalDate.of(2024, 3, 11));
    prefs.clear(); // e.g. "delete all data"
    expect(today()).toEqual(LocalDate.of(2024, 3, 10));
  });

  it.each(['Mars/Olympus_Mons', '', '   ', 'Asia/'])(
    'an invalid stored id (%j) falls back to the device zone',
    (id) => {
      vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
      prefs.setString(PrefKey.timeZone, id);
      expect(pinnedZone()).toBeNull();
      expect(zone()).toBe(LOS_ANGELES);
    },
  );

  it('setting an unknown id stores nothing (follows the device)', () => {
    setPinnedZoneId('Europe/Berlin');
    setPinnedZoneId('Nowhere/Town');
    expect(prefs.has(PrefKey.timeZone)).toBe(false);
  });

  it('the test override (setClock) wins over the setting; resetClock gives the setting back', () => {
    setPinnedZoneId('Asia/Dhaka');
    setClock({ zone: ZoneOffset.ofHours(-3) });
    expect(zone()).toEqual(ZoneOffset.ofHours(-3));
    resetClock();
    expect(zone().id()).toBe('Asia/Dhaka');
  });
});

/** Month ends (Jan: LA at −8, Jul: LA at −7) and the year end; 00:30 and 23:30 local. */
const MOMENTS: readonly LocalDateTime[] = [
  LocalDate.of(2024, 1, 31),
  LocalDate.of(2024, 7, 31),
  LocalDate.of(2024, 12, 31),
].flatMap((day) => [LocalTime.of(0, 30), LocalTime.of(23, 30)].map((time) => day.atTime(time)));

describe.each(ZONE_SCENARIOS)('days and months in the app zone: %s', (_name, scenario) => {
  afterEach(() => {
    resetZoneScenario();
    resetAppContext();
  });

  const atStart = (date: LocalDate): Instant => date.atStartOfDay().atZone(scenario.appZone).toInstant();

  describe.each(MOMENTS.map((it) => [it.toString(), it] as const))('now = %s local', (_label, local) => {
    const day = local.toLocalDate();

    it('today, now and the start of today', () => {
      scenario.at(local);
      expect(zone().id()).toBe(scenario.appZone.id());
      expect(today()).toEqual(day);
      expect(nowLocal()).toEqual(local);
      expect(nowLocalTime()).toEqual(local.toLocalTime());
      expect(toLocalDate(nowInstant())).toEqual(day);
      expect(startOfToday()).toEqual(atStart(day));
      expect(todayStartOfDay()).toEqual(atStart(day));
      expect(toUTC(local)).toEqual(nowInstant());
    });

    it('relative day texts ("Today", "Yesterday") and file names', () => {
      scenario.at(local);
      const locale = Locale.getDefault();
      Locale.setDefault(Locale.ENGLISH);
      try {
        expect(formatInstant(nowInstant(), { weekDay: true })).toMatch(/^Today, /);
        expect(formatInstant(atStart(day).minusSeconds(1), { weekDay: true })).toMatch(/^Yesterday, /);
        expect(closeDay(day)).toBe('Today');
        expect(closeDay(day.plusDays(1))).toBe('Tomorrow');
        expect(fileTimestampNow()).toBe(
          `${day.toString().replaceAll('-', '')}-${local.toLocalTime().toString().replace(':', '')}`,
        );
      } finally {
        Locale.setDefault(locale);
      }
    });

    it('the current month period and its boundaries (start day 1 and 15), now inside', () => {
      scenario.at(local);
      const period = currentMonthPeriod(1);
      expect([period.month?.monthValue, period.year]).toEqual([day.monthValue(), day.year()]);
      const range = toRange(period, 1);
      expect(range.from).toEqual(atStart(day.withDayOfMonth(1)));
      expect(range.to).toEqual(atStart(day.withDayOfMonth(1).plusMonths(1)).minusNanos(1));
      expect(rangeIncludes(range, nowInstant())).toBe(true);

      // the 31st: the period that started on the 15th
      const custom = toRange(currentMonthPeriod(15), 15);
      expect(custom.from).toEqual(atStart(day.withDayOfMonth(15)));
      expect(custom.to).toEqual(atStart(day.plusMonths(1).withDayOfMonth(15)).minusSeconds(1));
      expect(rangeIncludes(custom, nowInstant())).toBe(true);
    });

    it('the selected period starts at the current month; the month arrows use the current year', () => {
      scenario.at(local);
      expect(initSelectedPeriod(1, true).month?.monthValue).toBe(day.monthValue());
      // a month without a year steps from the current year (Dec 31, 23:30 in Los Angeles: still 2024)
      const { month } = useAppContext.getState().selectedPeriod;
      const next = stepSelectedMonth({ month, year: null, fromToRange: null, lastNRange: null }, 1);
      expect([next?.month?.monthValue, next?.year]).toEqual([day.plusMonths(1).monthValue(), day.plusMonths(1).year()]);
    });

    it('last-N ranges step calendar units in the app zone', () => {
      scenario.at(local);
      const from = lastNFrom(LastNTimeRange({ periodN: 1, periodType: IntervalType.MONTH }));
      expect(from.atZone(scenario.appZone).toLocalDateTime()).toEqual(local.minusMonths(1));
    });
  });

  it('planned stepping (incrementDate) keeps the wall-clock time and clamps month ends in the app zone', () => {
    scenario.at(LocalDateTime.of(2024, 1, 1, 12, 0));
    const start = LocalDateTime.of(2024, 1, 31, 0, 30);
    const steps = [IntervalType.MONTH, IntervalType.MONTH, IntervalType.YEAR, IntervalType.DAY, IntervalType.WEEK];
    let instant = toUTC(start);
    const seen: string[] = [];
    for (const type of steps) {
      instant = incrementDate(type, instant, 1);
      seen.push(instant.atZone(scenario.appZone).toLocalDateTime().toString());
    }
    expect(seen).toEqual([
      '2024-02-29T00:30',
      '2024-03-29T00:30',
      '2025-03-29T00:30',
      '2025-03-30T00:30',
      '2025-04-06T00:30',
    ]);
  });
});
