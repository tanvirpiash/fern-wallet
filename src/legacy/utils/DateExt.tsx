import { getCalendars } from 'expo-localization';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { INSTANT_MAX_SAFE, INSTANT_MIN_SAFE } from '@ivy/base/time/TimeRange';
import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import { DateTimeFormatter, Instant, LocalDate, LocalDateTime, LocalTime, ZoneId, ZoneOffset } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';
import { R } from '@ivy/R';

/** @deprecated Use the TimeProvider interface via DI */
export function timeNowLocal(): LocalDateTime {
  return LocalDateTime.now();
}

/** @deprecated Use the TimeProvider interface via DI */
export function dateNowLocal(): LocalDate {
  return LocalDate.now();
}

/**
 * @deprecated Use the TimeProvider interface via DI
 * @Total
 */
export function timeNowUTC(): LocalDateTime {
  return LocalDateTime.now(ZoneOffset.UTC);
}

/**
 * @deprecated Use the TimeProvider interface via DI
 * @Total
 */
export function timeUTC(): LocalTime {
  return LocalTime.now(ZoneOffset.UTC);
}

/**
 * @deprecated Use the TimeProvider interface via DI
 * @Total
 */
export function dateNowUTC(): LocalDate {
  return LocalDate.now(ZoneOffset.UTC);
}

/** @deprecated Use the TimeProvider interface via DI + atStartOfDay() */
export function startOfDayNowUTC(): LocalDateTime {
  return dateNowUTC().atStartOfDay();
}

export function toEpochSeconds(self: LocalDateTime): number {
  return self.toEpochSecond(ZoneOffset.UTC);
}

export function millis(self: LocalDateTime): number {
  return self.toInstant(ZoneOffset.UTC).toEpochMilli();
}

/**
 * @deprecated Use the TimeConverter interface via DI
 *
 * NOTE(port): `LocalDateTime.formatNicely(noWeekDay, zone)` and `LocalDate.formatNicely(pattern, patternNoWeekDay, zone)`
 * are one overloaded function, dispatched on the receiver type.
 */
export function formatNicely(self: LocalDateTime, noWeekDay?: boolean, zone?: ZoneId): string;
/** @deprecated Use the TimeConverter interface via DI */
export function formatNicely(self: LocalDate, pattern?: string, patternNoWeekDay?: string, zone?: ZoneId): string;
export function formatNicely(
  self: LocalDateTime | LocalDate,
  arg1?: boolean | string,
  arg2?: ZoneId | string,
  arg3?: ZoneId,
): string {
  if (self instanceof LocalDateTime) {
    return formatNicelyDateTime(
      self,
      (arg1 as boolean | undefined) ?? false,
      (arg2 as ZoneId | undefined) ?? ZoneId.systemDefault(),
    );
  }
  return formatNicelyDate(
    self,
    (arg1 as string | undefined) ?? 'EEE, dd MMM',
    (arg2 as string | undefined) ?? 'dd MMM',
    arg3 ?? ZoneId.systemDefault(),
  );
}

/** `fun LocalDateTime.formatNicely(noWeekDay: Boolean = false, zone: ZoneId = ZoneOffset.systemDefault())` */
function formatNicelyDateTime(self: LocalDateTime, noWeekDay: boolean, zone: ZoneId): string {
  const today = dateNowUTC();
  const isThisYear = today.year() === self.year();

  const patternNoWeekDay = 'dd MMM';

  if (noWeekDay) {
    if (isThisYear) {
      return formatLocal(self, patternNoWeekDay);
    } else {
      return formatLocal(self, 'dd MMM, yyyy');
    }
  }

  const date = self.toLocalDate();
  if (date.equals(today)) {
    return stringRes(R.string.today_date, formatLocal(self, patternNoWeekDay, zone));
  } else if (date.equals(today.minusDays(1))) {
    return stringRes(R.string.yesterday_date, formatLocal(self, patternNoWeekDay, zone));
  } else if (date.equals(today.plusDays(1))) {
    return stringRes(R.string.tomorrow_date, formatLocal(self, patternNoWeekDay, zone));
  } else {
    if (isThisYear) {
      return formatLocal(self, 'EEE, dd MMM', zone);
    } else {
      return formatLocal(self, 'dd MMM, yyyy', zone);
    }
  }
}

export function getISOFormattedDateTime(self: LocalDateTime): string {
  return formatLocal(self, 'yyyyMMdd-HHmm');
}

/** @deprecated Use the TimeConverter interface via DI */
export function formatNicelyWithTime(
  self: LocalDateTime,
  noWeekDay = true,
  zone: ZoneId = ZoneId.systemDefault(),
): string {
  const today = dateNowUTC();
  const isThisYear = today.year() === self.year();

  const patternNoWeekDay = 'dd MMM HH:mm';

  if (noWeekDay) {
    if (isThisYear) {
      return formatLocal(self, patternNoWeekDay);
    } else {
      return formatLocal(self, 'dd MMM, yyyy HH:mm');
    }
  }

  const date = self.toLocalDate();
  if (date.equals(today)) {
    return stringRes(R.string.today_date, formatLocal(self, patternNoWeekDay, zone));
  } else if (date.equals(today.minusDays(1))) {
    return stringRes(R.string.yesterday_date, formatLocal(self, patternNoWeekDay, zone));
  } else if (date.equals(today.plusDays(1))) {
    // NOTE(port): Kotlin passes a format arg to `R.string.tomorrow` (no placeholder); kept as is.
    return stringRes(R.string.tomorrow, formatLocal(self, patternNoWeekDay, zone));
  } else {
    if (isThisYear) {
      return formatLocal(self, 'EEE, dd MMM HH:mm', zone);
    } else {
      return formatLocal(self, 'dd MMM, yyyy HH:mm', zone);
    }
  }
}

/**
 * @deprecated Use the TimeConverter interface via DI
 *
 * NOTE(port): `android.text.format.DateFormat.getTimeFormat(context).format(millis)` -> the device's 12/24h
 * setting (expo-localization) and the system default time zone (`java.text.DateFormat` formats in it).
 * Hook-free (reads no composition local), but kept as a render-time function like the Kotlin `@Composable`.
 */
export function formatLocalTime(self: LocalDateTime): string {
  const is24Hour = getCalendars()[0]?.uses24hourClock ?? false;
  const pattern = is24Hour ? 'HH:mm' : 'h:mm a';
  return DateTimeFormatter.ofPattern(pattern)
    .withLocale(Locale.getDefault())
    .format(Instant.ofEpochMilli(millis(self)).atZone(ZoneId.systemDefault()));
}

/** @deprecated Use the TimeConverter interface via DI */
export function formatDateOnly(self: LocalDate): string {
  return formatLocal(self, 'MMM. dd', ZoneId.systemDefault());
}

/** @deprecated Use the TimeConverter interface via DI */
export function formatDateOnlyWithYear(self: LocalDate): string {
  return formatLocal(self, 'dd MMM, yyyy', ZoneId.systemDefault());
}

/** @deprecated Use the TimeConverter interface via DI */
export function formatDateWeekDayLong(self: LocalDate): string {
  return formatLocal(self, 'EEEE, dd MMM', ZoneId.systemDefault());
}

/** `fun LocalDate.formatNicely(pattern = "EEE, dd MMM", patternNoWeekDay = "dd MMM", zone = systemDefault())` */
function formatNicelyDate(self: LocalDate, pattern: string, patternNoWeekDay: string, zone: ZoneId): string {
  const closeDay_ = closeDay(self);
  if (closeDay_ != null) {
    return `${closeDay_}, ${formatLocal(self, patternNoWeekDay, zone)}`;
  } else {
    return formatLocal(self, pattern, zone);
  }
}

export function closeDay(self: LocalDate): string | null {
  const today = dateNowUTC();
  if (self.equals(today)) {
    return stringRes(R.string.today);
  } else if (self.equals(today.minusDays(1))) {
    return stringRes(R.string.yesterday);
  } else if (self.equals(today.plusDays(1))) {
    return stringRes(R.string.tomorrow);
  } else {
    return null;
  }
}

/**
 * NOTE(port): `LocalDateTime.formatLocal(pattern = "dd MMM yyyy, HH:mm", zone)` and
 * `LocalDate.formatLocal(pattern = "dd MMM yyyy", zone)` are one overloaded function, dispatched on the receiver.
 * `.withZone(zone)` is dropped: it only matters for zone pattern letters, which these patterns don't use.
 */
export function formatLocal(self: LocalDateTime, pattern?: string, zone?: ZoneId): string;
export function formatLocal(self: LocalDate, pattern?: string, zone?: ZoneId): string;
export function formatLocal(
  self: LocalDateTime | LocalDate,
  pattern?: string,
  zone: ZoneId = ZoneId.systemDefault(),
): string {
  if (self instanceof LocalDateTime) {
    const localDateTime = convertUTCtoLocal(self, zone);
    // NOTE(port): `temporal.format(formatter)` -> `formatter.format(temporal)` (the runtime's locale-aware formatter).
    return (
      DateTimeFormatter.ofPattern(pattern ?? 'dd MMM yyyy, HH:mm')
        .withLocale(Locale.getDefault())
        // .withZone(zone) // this is if you want to display the Zone in the pattern
        .format(localDateTime.atZone(zone))
    );
  }
  return (
    DateTimeFormatter.ofPattern(pattern ?? 'dd MMM yyyy')
      .withLocale(Locale.getDefault())
      // .withZone(zone) // this is if you want to display the Zone in the pattern
      .format(self)
  );
}

/** Kotlin `fun LocalDateTime.format(pattern: String): String` */
export function format(self: LocalDateTime, pattern: string): string {
  return DateTimeFormatter.ofPattern(pattern).format(self);
}

/** @deprecated Use the TimeConverter interface via DI */
export function convertUTCtoLocal(self: LocalDateTime, zone: ZoneId = ZoneId.systemDefault()): LocalDateTime {
  return convertUTCto(self, zone);
}

/** @deprecated Use the TimeConverter interface via DI */
export function convertUTCto(self: LocalDateTime, zone: ZoneId): LocalDateTime {
  return self.plusSeconds(self.atZone(zone).offset().totalSeconds());
}

/**
 * @deprecated Use the TimeConverter interface via DI
 *
 * NOTE(port): `LocalTime.convertLocalToUTC()` and `LocalDateTime.convertLocalToUTC()` are one overloaded function.
 */
export function convertLocalToUTC(self: LocalTime): LocalTime;
/** @deprecated Use the TimeConverter interface via DI */
export function convertLocalToUTC(self: LocalDateTime): LocalDateTime;
export function convertLocalToUTC(self: LocalTime | LocalDateTime): LocalTime | LocalDateTime {
  const offset = timeNowLocal().atZone(ZoneId.systemDefault()).offset().totalSeconds();
  return self.minusSeconds(offset);
}

/** @deprecated Use the TimeConverter interface via DI */
export function convertUTCToLocal(self: LocalTime): LocalTime {
  const offset = timeNowLocal().atZone(ZoneId.systemDefault()).offset().totalSeconds();
  return self.plusSeconds(offset);
}

export function startOfMonth(date: LocalDate, timeConverter: TimeConverter): Instant {
  const startOfMonthLocal = date.withDayOfMonth(1).atStartOfDay();
  return timeConverter.toUTC(startOfMonthLocal);
}

export function endOfMonth(date: LocalDate, timeConverter: TimeConverter): Instant {
  const endOfMonthLocal = date.withDayOfMonth(date.lengthOfMonth()).atTime(LocalTime.MAX);
  return timeConverter.toUTC(endOfMonthLocal);
}

export function atEndOfDay(self: LocalDate): LocalDateTime {
  return self.atTime(23, 59, 59);
}

export function ivyMinTime(): Instant {
  return INSTANT_MIN_SAFE;
}

export function ivyMaxTime(): Instant {
  return INSTANT_MAX_SAFE;
}

export function withDayOfMonthSafe(self: LocalDate, targetDayOfMonth: number): LocalDate {
  const maxDayOfMonth = self.lengthOfMonth();
  return self.withDayOfMonth(targetDayOfMonth > maxDayOfMonth ? maxDayOfMonth : targetDayOfMonth);
}
