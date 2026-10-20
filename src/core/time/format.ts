/**
 * Date / time texts (was the Kotlin `TimeFormatter` / `IvyTimeFormatter`). Possible outputs:
 *   Today, Aug 29 · Thu, Aug 29 2025 · Yesterday, May 05 17:03 · Sep 15 22:21 · Oct 16 12:30 AM
 *
 *   formatDateTime(dateTime, { weekDay: false })              // "Aug 29"
 *   formatDateTime(dateTime, { weekDay: true, time: true })   // "Today, Aug 29 12:30 PM"
 *   formatInstant(instant, style)                             // the instant in the device's zone
 *   formatTime(localTime)                                     // "07:30" / "7:30 AM"
 *
 * The year shows when it isn't the current one; the 12/24h clock follows the device (tests: `setUses24HourClock`).
 */
import { getCalendars } from 'expo-localization';
import { LocalDateTime, ZoneOffset, type Instant, type LocalDate, type LocalTime } from '@js-joda/core';
import { t } from '@ivy/core/i18n';
import { Locale } from '@ivy/core/i18n/locale';
import { nowUtc, todayUtc, toLocalDateTime, today, zone } from './clock';
import { DateTimeFormatter } from './dateTimeFormatter';

export interface DateStyle {
  /** Yesterday / Today / Tomorrow, else Mon / Tue / … / Sun */
  readonly weekDay: boolean;
  /** append the time of day */
  readonly time?: boolean;
}

let uses24HourClockOverride: boolean | null = null;

/** Test seam: pins the device's 12/24h setting (null = read the device). */
export function setUses24HourClock(value: boolean | null): void {
  uses24HourClockOverride = value;
}

/** The device's 24h clock setting (Android `DateFormat.is24HourFormat`). */
export function uses24HourClock(): boolean {
  return uses24HourClockOverride ?? getCalendars()[0]?.uses24hourClock ?? false;
}

function timePattern(): string {
  return uses24HourClock() ? 'HH:mm' : 'h:mm a';
}

type RelativeDay = 'yesterday' | 'today' | 'tomorrow';

function relativeDay(dateTime: LocalDateTime, todayDate: LocalDate): RelativeDay | null {
  const date = dateTime.toLocalDate();
  if (date.equals(todayDate)) return 'today';
  if (date.equals(todayDate.plusDays(1))) return 'tomorrow';
  if (date.equals(todayDate.minusDays(1))) return 'yesterday';
  return null;
}

/** A local date-time as text. */
export function formatDateTime(dateTime: LocalDateTime, style: DateStyle): string {
  const todayDate = today();
  const relative = style.weekDay ? relativeDay(dateTime, todayDate) : null;
  let pattern = '';
  if (relative == null && style.weekDay) pattern += 'EEE, ';
  pattern += 'MMM d';
  if (dateTime.year() !== todayDate.year()) pattern += ' yyyy';
  if (style.time === true) pattern += ` ${timePattern()}`;
  const formatted = DateTimeFormatter.ofPattern(pattern, Locale.getDefault()).format(dateTime);
  return relative != null ? `${t(relative)}, ${formatted}` : formatted;
}

/** A time of day as text ("07:30" / "7:30 AM"). */
export function formatTime(time: LocalTime): string {
  return DateTimeFormatter.ofPattern(timePattern(), Locale.getDefault()).format(time);
}

/** An instant in the device's time zone. */
export function formatInstant(instant: Instant, style: DateStyle): string {
  return formatDateTime(toLocalDateTime(instant), style);
}

/** An instant's UTC date-time. */
export function formatInstantUtc(instant: Instant, style: DateStyle): string {
  return formatDateTime(LocalDateTime.ofInstant(instant, ZoneOffset.UTC), style);
}

// ---------------------------------------------------------------- pattern texts (Kotlin DateExt)

/** Kotlin `LocalDate.formatLocal(pattern)`: the date with a java.time pattern in the app locale. */
export function formatDate(date: LocalDate, pattern = 'dd MMM yyyy'): string {
  return DateTimeFormatter.ofPattern(pattern).withLocale(Locale.getDefault()).format(date);
}

/** Kotlin `formatDateOnly()`: "Mar. 05" */
export function formatDateOnly(date: LocalDate): string {
  return formatDate(date, 'MMM. dd');
}

/** Kotlin `formatDateOnlyWithYear()`: "05 Mar, 2024" */
export function formatDateOnlyWithYear(date: LocalDate): string {
  return formatDate(date, 'dd MMM, yyyy');
}

/** Kotlin `formatDateWeekDayLong()`: "Tuesday, 05 Mar" */
export function formatDateWeekDayLong(date: LocalDate): string {
  return formatDate(date, 'EEEE, dd MMM');
}

/** Kotlin `LocalDate.closeDay()`: Today / Yesterday / Tomorrow (relative to the UTC date), else null. */
export function closeDay(date: LocalDate): string | null {
  const todayDate = todayUtc();
  if (date.equals(todayDate)) return t('today');
  if (date.equals(todayDate.minusDays(1))) return t('yesterday');
  if (date.equals(todayDate.plusDays(1))) return t('tomorrow');
  return null;
}

/** Kotlin `LocalDate.formatNicely(pattern, patternNoWeekDay)`: "Today, 05 Mar", else the date with `pattern`. */
export function formatDateNicely(date: LocalDate, pattern = 'EEE, dd MMM', patternNoWeekDay = 'dd MMM'): string {
  const close = closeDay(date);
  return close != null ? `${close}, ${formatDate(date, patternNoWeekDay)}` : formatDate(date, pattern);
}

/**
 * Kotlin `timeNowUTC().getISOFormattedDateTime()`: "yyyyMMdd-HHmm" of the UTC now shifted by the device zone's offset
 * (`convertUTCtoLocal`), for file names.
 */
export function fileTimestampNow(): string {
  const utc = nowUtc();
  const local = utc.plusSeconds(utc.atZone(zone()).offset().totalSeconds());
  return DateTimeFormatter.ofPattern('yyyyMMdd-HHmm').withLocale(Locale.getDefault()).format(local.atZone(zone()));
}
