import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Instant, LocalDate, LocalTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock, toUTC } from './clock';
import { setUses24HourClock } from './format';
import { decodeDay, decodeTime, encodeDay, encodeTime, pickDate, pickDateOfInstant, pickTime } from './pickers';

type OpenProps = Parameters<typeof DateTimePickerAndroid.open>[0];

const DAY_MS = 24 * 60 * 60 * 1000;
const event = { nativeEvent: { timestamp: 0, utcOffset: 0 } } as never;

/**
 * What the native dialog (`@react-native-community/datetimepicker`, Android) does with `timeZoneName: 'UTC'`: it
 * shows the value's calendar fields in UTC, and a picked day comes back as that day at the value's UTC time of day
 * (`DatePickerModule.onDateSet`), a picked time as the value's UTC day at that time (`TimePickerModule.onTimeSet`).
 */
const nativeDialog = {
  shownDay: (value: Date): LocalDate =>
    LocalDate.of(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate()),
  dateSet: (value: Date, day: LocalDate): Date =>
    new Date(
      Date.UTC(day.year(), day.monthValue() - 1, day.dayOfMonth(), value.getUTCHours(), value.getUTCMinutes(), 0),
    ),
  shownTime: (value: Date): LocalTime => LocalTime.of(value.getUTCHours(), value.getUTCMinutes()),
  timeSet: (value: Date, time: LocalTime): Date =>
    new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate(), time.hour(), time.minute(), 0)),
};

const ZONES: readonly (readonly [string, ZoneId])[] = [
  ['Asia/Dhaka (+6)', ZoneId.of('Asia/Dhaka')],
  ['America/Los_Angeles (−8/−7)', ZoneId.of('America/Los_Angeles')],
  ['Pacific/Kiritimati (+14)', ZoneId.of('Pacific/Kiritimati')],
  ['UTC', ZoneOffset.UTC],
];

/** Every day of 2024 (a leap year) and the first day of 2025. */
const DAYS_2024: readonly LocalDate[] = Array.from({ length: 367 }, (_, i) => LocalDate.of(2024, 1, 1).plusDays(i));

describe('pickers (stubbed DateTimePickerAndroid)', () => {
  let opened: OpenProps[];

  beforeEach(() => {
    opened = [];
    vi.spyOn(DateTimePickerAndroid, 'open').mockImplementation((props: OpenProps) => {
      opened.push(props);
    });
    // "now" = 2024-08-04 23:30 UTC = 2024-08-05 01:30 at UTC+2
    setClock({ now: Instant.parse('2024-08-04T23:30:00Z'), zone: ZoneOffset.ofHours(2) });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetClock();
    setUses24HourClock(null);
  });

  const last = (): OpenProps => opened[opened.length - 1]!;

  describe('pickDate', () => {
    it('opens a UTC date dialog on the initial day and resolves the picked day', async () => {
      const picked = pickDate({ initial: LocalDate.of(2024, 3, 10) });
      expect(last()).toMatchObject({ mode: 'date', timeZoneName: 'UTC' });
      expect(last().value.getTime()).toBe(LocalDate.of(2024, 3, 10).toEpochDay() * DAY_MS);
      last().onValueChange!(event, new Date(LocalDate.of(2024, 3, 12).toEpochDay() * DAY_MS + 5000));
      await expect(picked).resolves.toEqual(LocalDate.of(2024, 3, 12));
    });

    it('starts on today (app zone) without an initial day', async () => {
      const picked = pickDate();
      expect(last().value.getTime()).toBe(LocalDate.of(2024, 8, 5).toEpochDay() * DAY_MS);
      last().onDismiss!();
      await expect(picked).resolves.toBeNull();
    });

    it.each([
      [
        'initial',
        { initial: LocalDate.of(2024, 1, 2), min: LocalDate.of(2024, 1, 1), max: LocalDate.of(2024, 1, 3) },
        LocalDate.of(2024, 1, 2),
      ],
      ['max', { min: LocalDate.of(2024, 1, 1), max: LocalDate.of(2024, 1, 3) }, LocalDate.of(2024, 1, 3)],
      ['min', { min: LocalDate.of(2024, 1, 1) }, LocalDate.of(2024, 1, 1)],
      ['nothing', {}, null],
    ] as const)(
      'cancelled: resolves what the Kotlin cancel listeners reported last (%s)',
      async (_name, options, expected) => {
        const picked = pickDate(options);
        last().onDismiss!();
        await expect(picked).resolves.toEqual(expected);
      },
    );

    it('does not limit the dialog with min / max (like Kotlin)', () => {
      void pickDate({ min: LocalDate.of(2024, 1, 1), max: LocalDate.of(2024, 1, 3) });
      expect(last().minimumDate).toBeUndefined();
      expect(last().maximumDate).toBeUndefined();
    });

    it('resolves null when the dialog fails', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const picked = pickDate();
      last().onError!(new Error('no activity'));
      await expect(picked).resolves.toBeNull();
    });
  });

  describe('pickDateOfInstant', () => {
    it("opens on the instant's day in the app zone and resolves exactly the picked day", async () => {
      // 2024-08-04T23:30Z is Aug 5 at UTC+2: the dialog shows Aug 5 (it showed the UTC day, Aug 4, before)
      const picked = pickDateOfInstant(Instant.parse('2024-08-04T23:30:00Z'));
      expect(last()).toMatchObject({ mode: 'date', timeZoneName: 'UTC' });
      expect(nativeDialog.shownDay(last().value)).toEqual(LocalDate.of(2024, 8, 5));
      last().onValueChange!(event, nativeDialog.dateSet(last().value, LocalDate.of(2024, 8, 10)));
      await expect(picked).resolves.toEqual(LocalDate.of(2024, 8, 10));
    });

    it('starts at today without an instant; cancelled: null', async () => {
      const picked = pickDateOfInstant(null);
      expect(nativeDialog.shownDay(last().value)).toEqual(LocalDate.of(2024, 8, 5));
      last().onDismiss!();
      await expect(picked).resolves.toBeNull();
    });

    describe.each(ZONES)('round-trips every day of 2024 at 00:30 and 23:30 in %s', (_name, appZone) => {
      beforeEach(() => setClock({ zone: appZone }));

      it.each([LocalTime.of(0, 30), LocalTime.of(23, 30)])('at %s', async (time) => {
        for (const day of DAYS_2024) {
          const instant = toUTC(day.atTime(time));
          // the transaction's day opens …
          const picked = pickDateOfInstant(instant);
          expect(nativeDialog.shownDay(last().value)).toEqual(day);
          // … and re-picking it (or the next day) resolves exactly that day
          last().onValueChange!(event, nativeDialog.dateSet(last().value, day));
          await expect(picked).resolves.toEqual(day);
          const next = pickDateOfInstant(instant);
          last().onValueChange!(event, nativeDialog.dateSet(last().value, day.plusDays(1)));
          await expect(next).resolves.toEqual(day.plusDays(1));
        }
      });
    });

    it('the old code path opened on the UTC day: 00:30 in Dhaka showed the day before (the reported bug)', () => {
      setClock({ zone: ZoneId.of('Asia/Dhaka') });
      const instant = toUTC(LocalDate.of(2024, 3, 10).atTime(0, 30));
      // old: `value: new Date(instant.toEpochMilli())` in a UTC dialog
      expect(nativeDialog.shownDay(new Date(instant.toEpochMilli()))).toEqual(LocalDate.of(2024, 3, 9));
      void pickDateOfInstant(instant);
      expect(nativeDialog.shownDay(last().value)).toEqual(LocalDate.of(2024, 3, 10));
    });
  });

  describe('pickTime', () => {
    it('opens a UTC time dialog on the initial time with the device 12/24h setting and resolves the picked time', async () => {
      setUses24HourClock(true);
      const picked = pickTime({ initial: LocalTime.of(7, 45) });
      expect(last()).toMatchObject({ mode: 'time', is24Hour: true, timeZoneName: 'UTC' });
      expect(nativeDialog.shownTime(last().value)).toEqual(LocalTime.of(7, 45));
      last().onValueChange!(event, nativeDialog.timeSet(last().value, LocalTime.of(19, 5)));
      await expect(picked).resolves.toEqual(LocalTime.of(19, 5));
    });

    it('starts at the time now in the app zone; cancelled: null', async () => {
      const picked = pickTime();
      expect(last().is24Hour).toBe(false);
      expect(nativeDialog.shownTime(last().value)).toEqual(LocalTime.of(1, 30));
      last().onDismiss!();
      await expect(picked).resolves.toBeNull();
    });

    it.each(ZONES)('round-trips every minute of the day whatever the zone (%s)', async (_name, appZone) => {
      setClock({ zone: appZone });
      for (let minute = 0; minute < 24 * 60; minute++) {
        const time = LocalTime.of(Math.floor(minute / 60), minute % 60);
        const picked = pickTime({ initial: time });
        expect(nativeDialog.shownTime(last().value)).toEqual(time);
        last().onValueChange!(event, nativeDialog.timeSet(last().value, time));
        await expect(picked).resolves.toEqual(time);
      }
    });
  });

  describe('encode / decode', () => {
    it('a day is its UTC midnight, both ways, for every day of 2024 and around the epoch', () => {
      const days = [...DAYS_2024, LocalDate.of(1969, 12, 31), LocalDate.of(1970, 1, 1), LocalDate.of(1900, 3, 1)];
      for (const day of days) {
        expect(Math.abs(encodeDay(day).getTime() % DAY_MS)).toBe(0);
        expect(decodeDay(encodeDay(day))).toEqual(day);
        // the dialog keeps the value's time of day (0:00 here); any time of the day still decodes to the day
        expect(decodeDay(new Date(encodeDay(day).getTime() + DAY_MS - 1))).toEqual(day);
      }
    });

    it('a time of day is that time on 1970-01-01 UTC; seconds are dropped', () => {
      expect(encodeTime(LocalTime.of(23, 59, 30)).getTime()).toBe((23 * 60 + 59) * 60_000);
      expect(decodeTime(new Date(Date.UTC(2024, 2, 10, 7, 5, 33)))).toEqual(LocalTime.of(7, 5));
      expect(decodeTime(new Date(Date.UTC(1969, 11, 31, 22, 15)))).toEqual(LocalTime.of(22, 15));
    });
  });
});
