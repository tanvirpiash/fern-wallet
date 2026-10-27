/**
 * The date / time dialogs (Expo UI's Material 3 Compose `DatePickerDialog` / `TimePickerDialog`, user decision
 * 2026-10-27) as awaitable functions. Each call puts a request in `useDateTimeRequest`; the `DateTimeDialogs` host in
 * the root layout shows it and answers once, when the dialog closes (cancelled: `null`). A new request cancels one
 * still open.
 *
 *   const day = await pickDate({ initial: dueDate.toLocalDate() });      // null = cancelled
 *   const time = await pickTime({ initial: dateTime.toLocalTime() });
 *
 * The dialogs only exchange calendar values; nothing here converts a moment between zones, so the picked day / time
 * is exactly what the user tapped, whatever the device's or the app's zone. Callers turn it into an instant with the
 * app zone (`toUTC` of `./clock`).
 * - A day travels as its UTC midnight: Material 3's date picker works in UTC days (`encodeDay` / `decodeDay`).
 * - A time of day travels as that wall-clock time on 2001-01-15 in the device's zone, which is how the time dialog
 *   reads and sets hours and minutes (`java.util.Calendar`); no zone changes its offset on that day
 *   (`encodeTime` / `decodeTime`).
 */
import { LocalDate, LocalTime, type Instant } from '@js-joda/core';
import { create } from 'zustand';
import { nowInstant, nowLocalTime, toLocalDate, today } from './clock';
import { uses24HourClock } from './format';

const MILLISECONDS_IN_DAY = 24 * 60 * 60 * 1000;

/** The day as the date dialog's value: its midnight in UTC. */
export function encodeDay(day: LocalDate): Date {
  return new Date(day.toEpochDay() * MILLISECONDS_IN_DAY);
}

/** The date dialog's picked moment (a UTC midnight) as the calendar day it shows. */
export function decodeDay(value: Date): LocalDate {
  return LocalDate.ofEpochDay(Math.floor(value.getTime() / MILLISECONDS_IN_DAY));
}

/** The time of day as the time dialog's value: that wall-clock time on 2001-01-15 in the device's zone (seconds 0). */
export function encodeTime(time: LocalTime): Date {
  return new Date(2001, 0, 15, time.hour(), time.minute(), 0, 0);
}

/** The time dialog's picked moment as the wall-clock time it shows in the device's zone (seconds 0). */
export function decodeTime(value: Date): LocalTime {
  return LocalTime.of(value.getHours(), value.getMinutes());
}

/** An open dialog: what it shows, and how it answers (once). */
export type DateTimeRequest =
  | { readonly kind: 'date'; readonly initial: LocalDate; readonly answer: (day: LocalDate | null) => void }
  | {
      readonly kind: 'time';
      readonly initial: LocalTime;
      /** the device's 12 / 24-hour setting */
      readonly is24Hour: boolean;
      readonly answer: (time: LocalTime | null) => void;
    };

/** The dialog to show (`DateTimeDialogs`); null when none is open. */
export const useDateTimeRequest = create<{ readonly request: DateTimeRequest | null }>(() => ({ request: null }));

/** Opens a dialog for `make`'s request; resolves its answer. A dialog still open is cancelled first. */
function request<T>(make: (answer: (value: T | null) => void) => DateTimeRequest): Promise<T | null> {
  useDateTimeRequest.getState().request?.answer(null);
  return new Promise((resolve) => {
    let answered = false;
    const open = make((value) => {
      if (answered) return;
      answered = true;
      if (useDateTimeRequest.getState().request === open) useDateTimeRequest.setState({ request: null });
      resolve(value);
    });
    useDateTimeRequest.setState({ request: open });
  });
}

function openDay(initial: LocalDate): Promise<LocalDate | null> {
  return request<LocalDate>((answer) => ({ kind: 'date', initial, answer }));
}

export interface PickDateOptions {
  /** the preselected day (default: today) */
  readonly initial?: LocalDate | null;
}

/**
 * The day picker (Kotlin context `datePicker`). Resolves the picked day, or null when the dialog is cancelled.
 * NOTE: Kotlin's cancel listeners reported the initial day (else the other end of a range ± 1 day), so cancelling
 * moved a due date to noon or set a range end the user never picked.
 */
export function pickDate(options: PickDateOptions = {}): Promise<LocalDate | null> {
  return openDay(options.initial ?? today());
}

/**
 * The date picker of the transaction and loan screens (Kotlin `AndroidDateTimePicker.pickDate`): opens on the
 * instant's day in the app zone (default: today) and resolves the picked day. Cancelled: null.
 */
export function pickDateOfInstant(initial: Instant | null): Promise<LocalDate | null> {
  return openDay(toLocalDate(initial ?? nowInstant()));
}

export interface PickTimeOptions {
  /** the preselected time (default: now in the app zone) */
  readonly initial?: LocalTime | null;
}

/** The time picker (device 12/24h setting); seconds are 0. Cancelled: null. */
export function pickTime(options: PickTimeOptions = {}): Promise<LocalTime | null> {
  const initial = (options.initial ?? nowLocalTime()).withSecond(0).withNano(0);
  return request<LocalTime>((answer) => ({ kind: 'time', initial, is24Hour: uses24HourClock(), answer }));
}
