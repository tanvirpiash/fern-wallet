import { Instant, ZoneOffset } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Theme } from '@fern/features/settings/data/settings';
import {
  initSelectedPeriod,
  initStartDayOfMonth,
  resetAppContext,
  setDataBackupCompleted,
  setSelectedPeriod,
  setTheme,
  stepSelectedMonth,
  updateStartDayOfMonth,
  useAppContext,
} from './appContext';
import { PrefKey, prefs } from './storage/prefs';
import { resetClock, setClock } from './time/clock';
import { FromToTimeRange, Month, TimePeriod } from './time/period';

const state = () => useAppContext.getState();
const monthOf = (p: TimePeriod) => [p.month?.monthValue, p.year];

describe('appContext', () => {
  beforeEach(() => {
    // today: 2024-11-10 (UTC)
    setClock({ now: Instant.parse('2024-11-10T12:00:00Z'), zone: ZoneOffset.UTC });
    prefs.clear();
    resetAppContext();
  });
  afterEach(resetClock);

  it('starts with the current month (start day 1), light theme, no backup', () => {
    expect(monthOf(state().selectedPeriod)).toEqual([11, 2024]);
    expect(state()).toMatchObject({
      selectedPeriodInitialized: false,
      startDayOfMonth: 1,
      theme: Theme.LIGHT,
      dataBackupCompleted: false,
    });
  });

  it('initSelectedPeriod: the current month for the start day once, then keeps the selected period', () => {
    expect(monthOf(initSelectedPeriod(15))).toEqual([10, 2024]);
    expect(state().selectedPeriodInitialized).toBe(true);

    const chosen = TimePeriod({ month: Month.fromMonthValue(3), year: 2021 });
    setSelectedPeriod(chosen);
    expect(initSelectedPeriod(1)).toBe(chosen);
    expect(monthOf(initSelectedPeriod(1, true))).toEqual([11, 2024]);
  });

  it('initStartDayOfMonth reads the stored day (default 1)', () => {
    expect(initStartDayOfMonth()).toBe(1);
    prefs.setInt(PrefKey.startDateOfMonth, 20);
    expect(initStartDayOfMonth()).toBe(20);
    expect(state().startDayOfMonth).toBe(20);
  });

  it('updateStartDayOfMonth stores a valid day and restarts the selected period; other days change nothing', () => {
    setSelectedPeriod(TimePeriod({ month: Month.fromMonthValue(3), year: 2021 }));
    expect(updateStartDayOfMonth(12)).toBe(true);
    expect(prefs.getInt(PrefKey.startDateOfMonth, 1)).toBe(12);
    expect(state().startDayOfMonth).toBe(12);
    expect(monthOf(state().selectedPeriod)).toEqual([10, 2024]);

    for (const day of [0, 32, -1]) {
      expect(updateStartDayOfMonth(day)).toBe(false);
    }
    expect(prefs.getInt(PrefKey.startDateOfMonth, 1)).toBe(12);
    expect(state().startDayOfMonth).toBe(12);
  });

  it('stepSelectedMonth moves a month period (stored app-wide), not other periods', () => {
    const next = stepSelectedMonth(TimePeriod({ month: Month.fromMonthValue(12), year: 2020 }), 1);
    expect(monthOf(next!)).toEqual([1, 2021]);
    expect(state().selectedPeriod).toBe(next);
    // a month without a year is in the current (UTC) year
    expect(monthOf(stepSelectedMonth(TimePeriod({ month: Month.fromMonthValue(1) }), -1)!)).toEqual([12, 2023]);

    const before = state().selectedPeriod;
    expect(stepSelectedMonth(TimePeriod({ fromToRange: FromToTimeRange({ from: null, to: null }) }), 1)).toBeNull();
    expect(state().selectedPeriod).toBe(before);
  });

  it('theme and backup flag', () => {
    setTheme(Theme.AMOLED_DARK);
    setDataBackupCompleted(true);
    expect(state()).toMatchObject({ theme: Theme.AMOLED_DARK, dataBackupCompleted: true });
  });

  it('notifies subscribers (components re-render on change)', () => {
    const seen: number[] = [];
    const unsubscribe = useAppContext.subscribe((s) => seen.push(s.startDayOfMonth));
    updateStartDayOfMonth(5);
    unsubscribe();
    expect(seen.at(-1)).toBe(5);
  });
});
