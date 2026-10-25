/**
 * The native Android date / time dialogs (`DateTimePickerAndroid.open`) as awaitable functions. Each resolves once,
 * when the dialog closes (also when it fails to open: `null`).
 *
 *   const day = await pickDate({ initial: dueDate.toLocalDate() });      // null = cancelled
 *   const time = await pickTime({ initial: dateTime.toLocalTime() });
 *
 * The dialogs only exchange calendar values: both run in UTC (`timeZoneName: 'UTC'`), a day travels as that day's
 * UTC midnight and a time of day as that time on 1970-01-01 UTC (`encodeDay` / `decodeDay`, `encodeTime` /
 * `decodeTime`). Nothing here converts a moment between zones, so the picked day / time is exactly what the user
 * tapped; callers turn it into an instant with the app zone (`toUTC` of `./clock`).
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LocalDate, LocalTime, type Instant } from '@js-joda/core';
import { nowInstant, nowLocalTime, toLocalDate, today } from './clock';
import { uses24HourClock } from './format';

const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;
const MILLISECONDS_IN_MINUTE = 60 * 1000;

/** The day as the dialog's value: its midnight in UTC. */
export function encodeDay(day: LocalDate): Date {
  return new Date(day.toEpochDay() * MILLISECONDS_IN_DAY);
}

/** The dialog's picked moment (UTC) as the calendar day it shows. */
export function decodeDay(value: Date): LocalDate {
  return LocalDate.ofEpochDay(Math.floor(value.getTime() / MILLISECONDS_IN_DAY));
}

/** The time of day as the dialog's value: that time on 1970-01-01 in UTC (seconds dropped). */
export function encodeTime(time: LocalTime): Date {
  return new Date((time.hour() * 60 + time.minute()) * MILLISECONDS_IN_MINUTE);
}

/** The dialog's picked moment (UTC) as the time of day it shows (seconds 0). */
export function decodeTime(value: Date): LocalTime {
  const msOfDay = ((value.getTime() % MILLISECONDS_IN_DAY) + MILLISECONDS_IN_DAY) % MILLISECONDS_IN_DAY;
  const minuteOfDay = Math.floor(msOfDay / MILLISECONDS_IN_MINUTE);
  return LocalTime.of(Math.floor(minuteOfDay / 60), minuteOfDay % 60);
}

export interface PickDateOptions {
  /** the preselected day (default: today) */
  readonly initial?: LocalDate | null;
  /** see `pickDate` — like the Kotlin app, they don't limit the dialog */
  readonly min?: LocalDate | null;
  readonly max?: LocalDate | null;
}

function open(props: Parameters<typeof DateTimePickerAndroid.open>[0]): void {
  try {
    DateTimePickerAndroid.open(props);
  } catch (e) {
    props.onError?.(e as Error);
  }
}

function openDay(name: string, initial: LocalDate, cancelled: LocalDate | null): Promise<LocalDate | null> {
  return new Promise((resolve) => {
    open({
      mode: 'date',
      timeZoneName: 'UTC',
      value: encodeDay(initial),
      onValueChange: (_event, date) => resolve(decodeDay(date)),
      onDismiss: () => resolve(cancelled),
      onError: (e) => {
        console.warn(`[${name}] failed`, e);
        resolve(null);
      },
    });
  });
}

/**
 * The day picker (Kotlin `ivyContext.datePicker`). Resolves the picked day; when the dialog is cancelled it resolves
 * what the Kotlin cancel listeners last reported — `initial`, else `max`, else `min` — or null when none is given.
 */
export function pickDate(options: PickDateOptions = {}): Promise<LocalDate | null> {
  const initial = options.initial ?? null;
  return openDay('pickDate', initial ?? today(), initial ?? options.max ?? options.min ?? null);
}

/**
 * The date picker of the transaction and loan screens (Kotlin `AndroidDateTimePicker.pickDate`): opens on the
 * instant's day in the app zone (default: today) and resolves the picked day. Cancelled: null.
 */
export function pickDateOfInstant(initial: Instant | null): Promise<LocalDate | null> {
  return openDay('pickDateOfInstant', toLocalDate(initial ?? nowInstant()), null);
}

export interface PickTimeOptions {
  /** the preselected time (default: now in the app zone) */
  readonly initial?: LocalTime | null;
}

/** The time picker (device 12/24h setting); seconds are 0. Cancelled: null. */
export function pickTime(options: PickTimeOptions = {}): Promise<LocalTime | null> {
  const initial = options.initial ?? nowLocalTime();
  return new Promise((resolve) => {
    open({
      mode: 'time',
      is24Hour: uses24HourClock(),
      timeZoneName: 'UTC',
      value: encodeTime(initial),
      onValueChange: (_event, date) => resolve(decodeTime(date)),
      onDismiss: () => resolve(null),
      onError: (e) => {
        console.warn('[pickTime] failed', e);
        resolve(null);
      },
    });
  });
}
