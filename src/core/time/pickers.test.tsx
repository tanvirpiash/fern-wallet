import { Instant, LocalDate, LocalTime, ZoneId, ZoneOffset, ZoneRulesProvider } from '@js-joda/core';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DateTimeDialogs } from '@fern/fern/ui/dateTimeDialogs';
import { OverlayGate } from '@fern/fern/ui/overlays';
import { resetClock, setClock, toUTC } from './clock';
import { setUses24HourClock } from './format';
import { decodeDay, decodeTime, encodeDay, encodeTime, pickDate, pickDateOfInstant, pickTime } from './pickers';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What Expo UI's Compose dialogs do (`DatePickerView.kt`): the date dialog selects `initialDate`'s millis as a
 * Material 3 UTC day and answers the picked day's UTC midnight; the time dialog shows `initialDate`'s hour and minute
 * in the device's zone (`Calendar.getInstance()`) and answers `initialDate` with the picked hour and minute set there.
 * Node's local `Date` methods use `process.env.TZ`, the device zone here.
 */
const nativeDialog = {
  shownDay: (initialDate: string): LocalDate =>
    LocalDate.ofEpochDay(Math.floor(new Date(initialDate).getTime() / DAY_MS)),
  daySet: (day: LocalDate): Date => new Date(day.toEpochDay() * DAY_MS),
  shownTime: (initialDate: string): LocalTime => {
    const d = new Date(initialDate);
    return LocalTime.of(d.getHours(), d.getMinutes());
  },
  timeSet: (initialDate: string, time: LocalTime): Date => {
    const d = new Date(initialDate);
    d.setHours(time.hour(), time.minute());
    return d;
  },
};

const APP_ZONES: readonly (readonly [string, ZoneId])[] = [
  ['Asia/Dhaka (+6)', ZoneId.of('Asia/Dhaka')],
  ['America/Los_Angeles (−8/−7)', ZoneId.of('America/Los_Angeles')],
  ['Pacific/Kiritimati (+14)', ZoneId.of('Pacific/Kiritimati')],
  ['UTC', ZoneOffset.UTC],
];
/** device zones (the time dialog's calendar): with DST, half-hour DST, far east / west */
const DEVICE_ZONES = [
  'Asia/Dhaka',
  'America/Los_Angeles',
  'Australia/Lord_Howe',
  'Pacific/Kiritimati',
  'Pacific/Pago_Pago',
];

/** Every day of 2024 (a leap year) and the first day of 2025. */
const DAYS_2024: readonly LocalDate[] = Array.from({ length: 367 }, (_, i) => LocalDate.of(2024, 1, 1).plusDays(i));

const deviceZone = process.env.TZ;
let renderer: ReactTestRenderer;

beforeAll(async () => {
  await act(async () => {
    renderer = create(<DateTimeDialogs />);
  });
});
afterAll(async () => {
  await act(async () => renderer.unmount());
});

/** The open dialog (the host renders one at a time). */
function dialog(): ReactTestInstance {
  const open = renderer.root.findAll(
    (n) => n.type === ('DatePickerDialog' as never) || n.type === ('TimePickerDialog' as never),
  );
  expect(open).toHaveLength(1);
  return open[0]!;
}

/** Opens a dialog (`pick`), lets `user` act on it, returns what the picker resolved. */
async function withDialog<T>(pick: () => Promise<T>, user: (dialog: ReactTestInstance) => void): Promise<T> {
  let picked!: Promise<T>;
  await act(async () => {
    picked = pick();
  });
  await act(async () => user(dialog()));
  return picked;
}

describe('pickers (Expo UI dialogs, modeled)', () => {
  beforeEach(() => {
    // "now" = 2024-08-04 23:30 UTC = 2024-08-05 01:30 at UTC+2
    setClock({ now: Instant.parse('2024-08-04T23:30:00Z'), zone: ZoneOffset.ofHours(2) });
  });

  afterEach(() => {
    resetClock();
    setUses24HourClock(null);
    process.env.TZ = deviceZone;
  });

  describe('pickDate', () => {
    it('opens the date dialog on the initial day and resolves the picked day', async () => {
      const picked = await withDialog(
        () => pickDate({ initial: LocalDate.of(2024, 3, 10) }),
        (d) => {
          expect(d.type).toBe('DatePickerDialog');
          expect(nativeDialog.shownDay(d.props.initialDate)).toEqual(LocalDate.of(2024, 3, 10));
          d.props.onDateSelected(nativeDialog.daySet(LocalDate.of(2024, 3, 12)));
        },
      );
      expect(picked).toEqual(LocalDate.of(2024, 3, 12));
      expect(renderer.root.findAll((n) => n.type === ('DatePickerDialog' as never))).toHaveLength(0);
    });

    it('starts on today (app zone) without an initial day; cancelled: null', async () => {
      const picked = await withDialog(
        () => pickDate(),
        (d) => {
          expect(nativeDialog.shownDay(d.props.initialDate)).toEqual(LocalDate.of(2024, 8, 5));
          d.props.onDismissRequest();
        },
      );
      expect(picked).toBeNull();
    });

    it('a new picker cancels the one still open', async () => {
      let first!: Promise<LocalDate | null>;
      await act(async () => {
        first = pickDate({ initial: LocalDate.of(2024, 1, 2) });
      });
      const second = await withDialog(
        () => pickDate({ initial: LocalDate.of(2024, 5, 6) }),
        (d) => {
          expect(nativeDialog.shownDay(d.props.initialDate)).toEqual(LocalDate.of(2024, 5, 6));
          d.props.onDateSelected(nativeDialog.daySet(LocalDate.of(2024, 5, 7)));
        },
      );
      await expect(first).resolves.toBeNull();
      expect(second).toEqual(LocalDate.of(2024, 5, 7));
    });
  });

  describe('pickDateOfInstant', () => {
    it("opens on the instant's day in the app zone", async () => {
      // 2024-08-04T23:30Z is Aug 5 at UTC+2
      const picked = await withDialog(
        () => pickDateOfInstant(Instant.parse('2024-08-04T23:30:00Z')),
        (d) => {
          expect(nativeDialog.shownDay(d.props.initialDate)).toEqual(LocalDate.of(2024, 8, 5));
          d.props.onDateSelected(nativeDialog.daySet(LocalDate.of(2024, 8, 10)));
        },
      );
      expect(picked).toEqual(LocalDate.of(2024, 8, 10));
    });

    describe.each(APP_ZONES)('round-trips every day of 2024 at 00:30 and 23:30 in %s', (_name, appZone) => {
      it.each(DEVICE_ZONES)('device zone %s', async (device) => {
        process.env.TZ = device;
        setClock({ zone: appZone });
        for (const time of [LocalTime.of(0, 30), LocalTime.of(23, 30)]) {
          for (const day of DAYS_2024) {
            const picked = await withDialog(
              () => pickDateOfInstant(toUTC(day.atTime(time))),
              (d) => {
                expect(nativeDialog.shownDay(d.props.initialDate)).toEqual(day);
                d.props.onDateSelected(nativeDialog.daySet(day.plusDays(1)));
              },
            );
            expect(picked).toEqual(day.plusDays(1));
          }
        }
      });
    });
  });

  describe('pickTime', () => {
    it('opens the time dialog on the initial time with the device 12/24h setting and resolves the picked time', async () => {
      setUses24HourClock(true);
      const picked = await withDialog(
        () => pickTime({ initial: LocalTime.of(7, 45) }),
        (d) => {
          expect(d.type).toBe('TimePickerDialog');
          expect(d.props.is24Hour).toBe(true);
          expect(nativeDialog.shownTime(d.props.initialDate)).toEqual(LocalTime.of(7, 45));
          d.props.onDateSelected(nativeDialog.timeSet(d.props.initialDate, LocalTime.of(19, 5)));
        },
      );
      expect(picked).toEqual(LocalTime.of(19, 5));
    });

    it('starts at the time now in the app zone; cancelled: null', async () => {
      const picked = await withDialog(
        () => pickTime(),
        (d) => {
          expect(d.props.is24Hour).toBe(false);
          expect(nativeDialog.shownTime(d.props.initialDate)).toEqual(LocalTime.of(1, 30));
          d.props.onDismissRequest();
        },
      );
      expect(picked).toBeNull();
    });

    it.each(DEVICE_ZONES)('round-trips every minute of the day in device zone %s', async (device) => {
      process.env.TZ = device;
      for (let minute = 0; minute < 24 * 60; minute++) {
        const time = LocalTime.of(Math.floor(minute / 60), minute % 60);
        const answer = LocalTime.of(Math.floor((minute + 7) / 60) % 24, (minute + 7) % 60);
        const picked = await withDialog(
          () => pickTime({ initial: time }),
          (d) => {
            expect(nativeDialog.shownTime(d.props.initialDate)).toEqual(time);
            d.props.onDateSelected(nativeDialog.timeSet(d.props.initialDate, answer));
          },
        );
        expect(picked).toEqual(answer);
      }
    });
  });

  describe('the app lock (an OverlayGate hides overlays)', () => {
    it('an open dialog is hidden while locked, comes back after unlocking and still answers', async () => {
      // the host sat outside the lock gate: the dialog stayed usable over the lock screen
      const shown = (r: ReactTestRenderer) => r.root.findAll((n) => n.type === ('DatePickerDialog' as never));
      const gated = (hidden: boolean) => (
        <OverlayGate hidden={hidden}>
          <DateTimeDialogs />
        </OverlayGate>
      );
      let locked!: ReactTestRenderer;
      await act(async () => {
        locked = create(gated(false));
      });
      let picked!: Promise<LocalDate | null>;
      await act(async () => {
        picked = pickDate({ initial: LocalDate.of(2024, 3, 10) });
      });
      expect(shown(locked)).toHaveLength(1);

      await act(async () => locked.update(gated(true)));
      expect(shown(locked)).toHaveLength(0);

      await act(async () => locked.update(gated(false)));
      const [again] = shown(locked);
      expect(nativeDialog.shownDay(again!.props.initialDate)).toEqual(LocalDate.of(2024, 3, 10));
      await act(async () => again!.props.onDateSelected(nativeDialog.daySet(LocalDate.of(2024, 3, 11))));
      expect(await picked).toEqual(LocalDate.of(2024, 3, 11));
      await act(async () => locked.unmount());
    });
  });

  describe('encode / decode', () => {
    it('a day is its UTC midnight, both ways, for every day of 2024 and around the epoch', () => {
      const days = [...DAYS_2024, LocalDate.of(1969, 12, 31), LocalDate.of(1970, 1, 1), LocalDate.of(1900, 3, 1)];
      for (const day of days) {
        expect(Math.abs(encodeDay(day).getTime() % DAY_MS)).toBe(0);
        expect(decodeDay(encodeDay(day))).toEqual(day);
        expect(decodeDay(new Date(encodeDay(day).getTime() + DAY_MS - 1))).toEqual(day);
      }
    });

    it('a time of day is that wall-clock time on 2001-01-15 in the device zone; seconds are dropped', () => {
      const value = encodeTime(LocalTime.of(23, 59, 30));
      expect([
        value.getFullYear(),
        value.getMonth(),
        value.getDate(),
        value.getHours(),
        value.getMinutes(),
        value.getSeconds(),
      ]).toEqual([2001, 0, 15, 23, 59, 0]);
      expect(decodeTime(new Date(2024, 2, 10, 7, 5, 33))).toEqual(LocalTime.of(7, 5));
    });

    it('no zone changes its offset on 2001-01-15 (the time dialog works on that day)', () => {
      const from = Instant.parse('2001-01-14T00:00:00Z');
      const to = Instant.parse('2001-01-17T00:00:00Z');
      const changing = [...new Set(ZoneRulesProvider.getAvailableZoneIds())].filter((id) => {
        const next = ZoneRulesProvider.getRules(id).nextTransition(from);
        return next != null && next.instant().isBefore(to);
      });
      expect(changing).toEqual([]);
    });
  });
});
