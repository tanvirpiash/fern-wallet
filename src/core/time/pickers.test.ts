import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Instant, LocalDate, LocalTime, ZoneOffset } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetClock, setClock } from './clock';
import { setUses24HourClock } from './format';
import { pickDate, pickDateOfInstant, pickTime } from './pickers';

type OpenProps = Parameters<typeof DateTimePickerAndroid.open>[0];

const DAY_MS = 24 * 60 * 60 * 1000;
const event = { nativeEvent: { timestamp: 0, utcOffset: 0 } } as never;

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

    it('starts on today (device zone) without an initial day', async () => {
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
    it('opens on the instant and reads the picked moment as a device-local date', async () => {
      const initial = Instant.parse('2024-08-04T23:30:00Z');
      const picked = pickDateOfInstant(initial);
      expect(last()).toMatchObject({ mode: 'date', timeZoneName: 'UTC' });
      expect(last().value.getTime()).toBe(initial.toEpochMilli());
      // the dialog keeps the time of day: 2024-08-10T23:30Z is Aug 11 at UTC+2
      last().onValueChange!(event, new Date(Instant.parse('2024-08-10T23:30:00Z').toEpochMilli()));
      await expect(picked).resolves.toEqual(LocalDate.of(2024, 8, 11));
    });

    it('starts at now without an instant; cancelled: null', async () => {
      const picked = pickDateOfInstant(null);
      expect(last().value.getTime()).toBe(Instant.parse('2024-08-04T23:30:00Z').toEpochMilli());
      last().onDismiss!();
      await expect(picked).resolves.toBeNull();
    });
  });

  describe('pickTime', () => {
    it('opens on the initial time with the device 12/24h setting and resolves the picked time', async () => {
      setUses24HourClock(true);
      const picked = pickTime({ initial: LocalTime.of(7, 45) });
      expect(last()).toMatchObject({ mode: 'time', is24Hour: true });
      expect([last().value.getHours(), last().value.getMinutes(), last().value.getSeconds()]).toEqual([7, 45, 0]);
      const value = new Date();
      value.setHours(19, 5, 33, 0);
      last().onValueChange!(event, value);
      await expect(picked).resolves.toEqual(LocalTime.of(19, 5));
    });

    it('starts at the local time now; cancelled: null', async () => {
      const picked = pickTime();
      expect(last().is24Hour).toBe(false);
      expect([last().value.getHours(), last().value.getMinutes()]).toEqual([1, 30]);
      last().onDismiss!();
      await expect(picked).resolves.toBeNull();
    });
  });
});
