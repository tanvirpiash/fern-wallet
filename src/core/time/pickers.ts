/**
 * The native Android date / time dialogs (`DateTimePickerAndroid.open`) as awaitable functions. Each resolves once,
 * when the dialog closes (also when it fails to open: `null`).
 *
 *   const day = await pickDate({ initial: dueDate.toLocalDate() });      // null = cancelled
 *   const time = await pickTime({ initial: dateTime.toLocalTime() });
 */
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Instant, LocalDate, LocalTime } from '@js-joda/core';
import { nowInstant, nowLocalTime, toLocalDate, today } from './clock';
import { uses24HourClock } from './format';

const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;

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

/**
 * The day picker (Kotlin `ivyContext.datePicker`, a `MaterialDatePicker` on UTC days). Resolves the picked day; when
 * the dialog is cancelled it resolves what the Kotlin cancel listeners last reported — `initial`, else `max`, else
 * `min` — or null when none is given.
 */
export function pickDate(options: PickDateOptions = {}): Promise<LocalDate | null> {
  const initial = options.initial ?? null;
  const cancelled = initial ?? options.max ?? options.min ?? null;
  return new Promise((resolve) => {
    open({
      mode: 'date',
      timeZoneName: 'UTC',
      value: new Date((initial ?? today()).toEpochDay() * MILLISECONDS_IN_DAY),
      onValueChange: (_event, date) => resolve(LocalDate.ofEpochDay(Math.trunc(date.getTime() / MILLISECONDS_IN_DAY))),
      onDismiss: () => resolve(cancelled),
      onError: (e) => {
        console.warn('[pickDate] failed', e);
        resolve(null);
      },
    });
  });
}

/**
 * The date picker of the transaction and loan screens (Kotlin `AndroidDateTimePicker.pickDate`, a Material3
 * `DatePicker` on UTC millis): opens on `initial`'s UTC day (default: now); the picked moment is read as a
 * device-local date. Cancelled: null.
 */
export function pickDateOfInstant(initial: Instant | null): Promise<LocalDate | null> {
  return new Promise((resolve) => {
    open({
      mode: 'date',
      timeZoneName: 'UTC',
      value: new Date((initial ?? nowInstant()).toEpochMilli()),
      onValueChange: (_event, date) => resolve(toLocalDate(Instant.ofEpochMilli(date.getTime()))),
      onDismiss: () => resolve(null),
      onError: (e) => {
        console.warn('[pickDateOfInstant] failed', e);
        resolve(null);
      },
    });
  });
}

export interface PickTimeOptions {
  /** the preselected time (default: now) */
  readonly initial?: LocalTime | null;
}

/** The time picker (device 12/24h setting); seconds are 0. Cancelled: null. */
export function pickTime(options: PickTimeOptions = {}): Promise<LocalTime | null> {
  const initial = options.initial ?? nowLocalTime();
  const value = new Date();
  value.setHours(initial.hour(), initial.minute(), 0, 0);
  return new Promise((resolve) => {
    open({
      mode: 'time',
      is24Hour: uses24HourClock(),
      value,
      onValueChange: (_event, date) => resolve(LocalTime.of(date.getHours(), date.getMinutes())),
      onDismiss: () => resolve(null),
      onError: (e) => {
        console.warn('[pickTime] failed', e);
        resolve(null);
      },
    });
  });
}
