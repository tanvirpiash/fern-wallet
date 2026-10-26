import { Instant, ZoneId } from '@js-joda/core';
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initSelectedPeriod, resetAppContext, setSelectedPeriod, useAppContext } from '@fern/core/appContext';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { resetClock, setClock, today, zone } from '@fern/core/time/clock';
import { Month, TimePeriod } from '@fern/core/time/period';
import {
  formatGmtOffset,
  readTimeZoneChoice,
  searchTimeZones,
  setTimeZone,
  timeZoneOptions,
  type TimeZoneOption,
} from './timeZones';

const WINTER = Instant.parse('2024-01-15T12:00:00Z');
const SUMMER = Instant.parse('2024-07-15T12:00:00Z');
const ids = (options: readonly TimeZoneOption[]) => options.map((it) => it.id);

describe('time zone options', () => {
  const options = timeZoneOptions(WINTER);

  it('formats GMT offsets', () => {
    expect([6 * 3600, 19800, -8 * 3600, 0, 14 * 3600, -(9 * 3600 + 30 * 60), 20700].map(formatGmtOffset)).toEqual([
      'GMT+6',
      'GMT+5:30',
      'GMT-8',
      'GMT+0',
      'GMT+14',
      'GMT-9:30',
      'GMT+5:45',
    ]);
  });

  it('lists the IANA area zones and UTC, not the legacy aliases', () => {
    expect(ids(options)).toEqual(expect.arrayContaining(['Asia/Dhaka', 'America/Los_Angeles', 'Pacific/Kiritimati']));
    expect(ids(options)).toContain('UTC');
    expect(ids(options).some((id) => /^(Etc|US|Canada|SystemV)\//.test(id) || id === 'PST8PDT')).toBe(false);
    expect(new Set(ids(options)).size).toBe(options.length);
    expect(options.length).toBeGreaterThan(300);
  });

  it('sorts by the offset at that moment, then by id', () => {
    for (let i = 1; i < options.length; i++) {
      const [a, b] = [options[i - 1]!, options[i]!];
      expect(a.offsetSeconds < b.offsetSeconds || (a.offsetSeconds === b.offsetSeconds && a.id < b.id)).toBe(true);
    }
    expect(options[0]?.offsetLabel).toBe('GMT-11');
    expect(options.at(-1)?.id).toBe('Pacific/Kiritimati');
  });

  it('describes a zone by city, region and its current offset', () => {
    const la = (at: Instant) => timeZoneOptions(at).find((it) => it.id === 'America/Los_Angeles');
    expect(la(WINTER)).toEqual({
      id: 'America/Los_Angeles',
      city: 'Los Angeles',
      region: 'America',
      offsetSeconds: -8 * 3600,
      offsetLabel: 'GMT-8',
    });
    expect(la(SUMMER)?.offsetLabel).toBe('GMT-7');
    expect(options.find((it) => it.id === 'America/Argentina/Buenos_Aires')).toMatchObject({
      city: 'Buenos Aires',
      region: 'America/Argentina',
    });
  });

  it('searches by city, region and id (any case, "_" = space)', () => {
    expect(ids(searchTimeZones(options, 'dhaka'))).toEqual(['Asia/Dhaka']);
    expect(ids(searchTimeZones(options, '  Los angeles '))).toEqual(['America/Los_Angeles']);
    expect(ids(searchTimeZones(options, 'los_angeles'))).toEqual(['America/Los_Angeles']);
    expect(searchTimeZones(options, 'asia/').every((it) => it.id.startsWith('Asia/'))).toBe(true);
    expect(ids(searchTimeZones(options, 'utc'))).toContain('UTC');
    expect(searchTimeZones(options, '')).toBe(options);
    expect(searchTimeZones(options, 'atlantis')).toEqual([]);
  });

  it('searches by offset: "gmt+6", "+5:30", "-8", "UTC−3"', () => {
    const gmt6 = searchTimeZones(options, 'gmt+6');
    expect(ids(gmt6)).toContain('Asia/Dhaka');
    expect(gmt6.every((it) => it.offsetSeconds === 6 * 3600)).toBe(true);
    expect(ids(searchTimeZones(options, '+5:30'))).toContain('Asia/Kolkata');
    expect(ids(searchTimeZones(options, '+05:30'))).toContain('Asia/Kolkata');
    expect(ids(searchTimeZones(options, '-8'))).toContain('America/Los_Angeles');
    expect(ids(searchTimeZones(options, 'UTC−3'))).toContain('America/Sao_Paulo');
    expect(ids(searchTimeZones(options, 'GMT +14'))).toEqual(['Pacific/Kiritimati']);
  });
});

describe('the time zone choice', () => {
  beforeEach(() => {
    vi.spyOn(ZoneId, 'systemDefault').mockReturnValue(ZoneId.of('Asia/Dhaka'));
    prefs.remove(PrefKey.timeZone);
    resetAppContext();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    prefs.remove(PrefKey.timeZone);
    resetClock();
    resetAppContext();
    queryClient.clear();
  });

  it('shows the device zone, or the pinned one', () => {
    expect(readTimeZoneChoice(WINTER)).toEqual({
      pinnedId: null,
      deviceLabel: 'Asia/Dhaka (GMT+6)',
      label: 'Device · Asia/Dhaka (GMT+6)',
    });
    setTimeZone('Europe/Berlin');
    expect(readTimeZoneChoice(WINTER)).toEqual({
      pinnedId: 'Europe/Berlin',
      deviceLabel: 'Asia/Dhaka (GMT+6)',
      label: 'Europe/Berlin (GMT+1)',
    });
    expect(readTimeZoneChoice(SUMMER).label).toBe('Europe/Berlin (GMT+2)');
    setTimeZone(null);
    expect(readTimeZoneChoice(WINTER).pinnedId).toBeNull();
    expect(zone().id()).toBe('Asia/Dhaka');
  });

  it('a stored id that is not a zone shows (and uses) the device zone', () => {
    prefs.setString(PrefKey.timeZone, 'Not/AZone');
    expect(readTimeZoneChoice(WINTER).pinnedId).toBeNull();
  });

  it('moves a selected current month to the current month of the new zone; keeps another period', () => {
    // 2024-01-31T20:00Z: Feb 1 in Dhaka (device), still Jan 31 in Los Angeles
    setClock({ now: Instant.parse('2024-01-31T20:00:00Z') });
    resetAppContext();
    initSelectedPeriod(1);
    const monthOf = () => useAppContext.getState().selectedPeriod.month?.monthValue;
    expect(monthOf()).toBe(2);
    setTimeZone('America/Los_Angeles');
    expect(today().toString()).toBe('2024-01-31');
    expect(monthOf()).toBe(1);

    setSelectedPeriod(TimePeriod({ month: Month.fromMonthValue(6), year: 2023 }));
    setTimeZone(null);
    expect(monthOf()).toBe(6);
  });

  it('refetches every query (not only the settings ones) when the zone changes', async () => {
    connectQueryInvalidation();
    let fetched = 0;
    const observer = new QueryObserver(queryClient, {
      queryKey: ['tz-test'],
      meta: { tables: ['transactions'] },
      queryFn: () => ++fetched,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await vi.waitFor(() => expect(fetched).toBe(1));
    prefs.setBoolean(PrefKey.hideIncome, true);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(fetched).toBe(1);
    setTimeZone('Europe/Berlin');
    await vi.waitFor(() => expect(fetched).toBe(2));
    unsubscribe();
    prefs.remove(PrefKey.hideIncome);
  });
});
