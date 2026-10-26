import { Instant, ZoneId, ZoneOffset } from '@js-joda/core';
import * as Localization from 'expo-localization';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStateStub } from '../../test/stubs/react-native';
import { initSelectedPeriod, resetAppContext, setSelectedPeriod, useAppContext } from './appContext';
import { followClockChanges } from './clockChanges';
import { queryClient } from './query';
import { prefs } from './storage/prefs';
import { deviceZone, refreshDeviceZone, resetClock, setClock, setPinnedZoneId, zone } from './time/clock';
import { currentMonthPeriod, Month, TimePeriod } from './time/period';

const LOS_ANGELES = ZoneId.of('America/Los_Angeles');
const calendarsIn = (timeZone: string) =>
  vi
    .spyOn(Localization, 'getCalendars')
    .mockReturnValue([{ calendar: 'gregory', uses24hourClock: false, firstWeekday: 1, timeZone }] as never);
const monthOf = (p: TimePeriod) => [p.month?.monthValue, p.year];

describe('device zone', () => {
  afterEach(() => {
    resetClock();
    vi.restoreAllMocks();
  });

  it('is read again from the system: a moved device is followed (js-joda keeps the zone at start)', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    calendarsIn('Asia/Dhaka');
    expect(deviceZone()).toBe(LOS_ANGELES);
    expect(refreshDeviceZone()).toBe(true);
    expect(deviceZone().id()).toBe('Asia/Dhaka');
    expect(zone().id()).toBe('Asia/Dhaka');
    expect(refreshDeviceZone()).toBe(false);
  });

  it('an unknown zone from the system keeps the current one', () => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(LOS_ANGELES);
    calendarsIn('Not/AZone');
    expect(refreshDeviceZone()).toBe(false);
    expect(deviceZone()).toBe(LOS_ANGELES);
  });
});

describe('followClockChanges', () => {
  let now = Instant.parse('2024-03-31T22:00:00Z');

  beforeEach(() => {
    prefs.clear();
    resetAppContext();
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(ZoneOffset.UTC);
    calendarsIn('UTC');
    setClock({ now: () => now });
    initSelectedPeriod(1);
  });
  afterEach(() => {
    resetClock();
    vi.restoreAllMocks();
  });

  it('a new day after a resume refetches every query and moves "this month" on; same day: only time-of-day queries', () => {
    followClockChanges();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    /** resumes that refetched every query */
    const everything = () => invalidate.mock.calls.filter((call) => call[0] === undefined).length;
    expect(monthOf(useAppContext.getState().selectedPeriod)).toEqual([3, 2024]);

    now = Instant.parse('2024-03-31T23:00:00Z');
    appStateStub.emit('change', 'background');
    appStateStub.emit('change', 'active');
    expect(everything()).toBe(0);
    const predicate = invalidate.mock.calls[0]?.[0]?.predicate;
    const query = (meta: object) => ({ meta }) as unknown as Parameters<NonNullable<typeof predicate>>[0];
    expect(predicate?.(query({ now: true }))).toBe(true);
    expect(predicate?.(query({ tables: ['transactions'] }))).toBe(false);

    // the app stayed in memory overnight
    now = Instant.parse('2024-04-01T08:00:00Z');
    appStateStub.emit('change', 'background');
    appStateStub.emit('change', 'active');
    expect(everything()).toBe(1);
    expect(monthOf(useAppContext.getState().selectedPeriod)).toEqual([4, 2024]);

    // an older month the user chose stays chosen
    setSelectedPeriod(TimePeriod({ month: Month.fromMonthValue(1), year: 2024 }));
    now = Instant.parse('2024-04-02T08:00:00Z');
    appStateStub.emit('change', 'active');
    expect(everything()).toBe(2);
    expect(monthOf(useAppContext.getState().selectedPeriod)).toEqual([1, 2024]);

    // another device zone (travel) refetches too, unless the "Time zone" setting pins one
    calendarsIn('Asia/Dhaka');
    appStateStub.emit('change', 'active');
    expect(everything()).toBe(3);
    setPinnedZoneId('Europe/Berlin');
    invalidate.mockClear();
    calendarsIn('America/Los_Angeles');
    appStateStub.emit('change', 'active');
    expect(everything()).toBe(0);
    expect(currentMonthPeriod(1).month?.monthValue).toBe(4);
  });
});
