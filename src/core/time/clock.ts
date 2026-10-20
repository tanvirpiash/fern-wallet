/**
 * "Now" and local ↔ UTC conversion (was the Kotlin `TimeProvider` / `TimeConverter` services). Local means the
 * device's time zone. Tests pin the clock and the zone with `setClock({ now, zone })` and undo it with `resetClock()`.
 *
 *   nowInstant()                   // Instant.now()
 *   today()                        // the device's local date
 *   toLocalDateTime(instant)       // instant → device-local date-time (out-of-range instants clamp to the safe bounds)
 *   toUTC(localDateTime)           // device-local date-time → instant
 */
import { DateTimeException, Instant, LocalDate, LocalDateTime, LocalTime, ZoneId, ZoneOffset } from '@js-joda/core';

export interface ClockOverride {
  /** a fixed instant, or a function returning "now" */
  readonly now?: Instant | (() => Instant);
  /** the device time zone */
  readonly zone?: ZoneId;
}

const systemNow = (): Instant => Instant.now();
const systemZone = (): ZoneId => ZoneId.systemDefault();

let nowFn: () => Instant = systemNow;
let zoneFn: () => ZoneId = systemZone;

/** Test seam: pins "now" and/or the time zone (fields left out keep their current value). */
export function setClock(override: ClockOverride): void {
  const { now, zone } = override;
  if (now !== undefined) nowFn = typeof now === 'function' ? now : () => now;
  if (zone !== undefined) zoneFn = () => zone;
}

/** Back to the system clock and zone. */
export function resetClock(): void {
  nowFn = systemNow;
  zoneFn = systemZone;
}

// ---------------------------------------------------------------- now

/** The device's time zone. */
export function zone(): ZoneId {
  return zoneFn();
}

export function nowInstant(): Instant {
  return nowFn();
}

/** Now as a device-local date-time. */
export function nowLocal(): LocalDateTime {
  return LocalDateTime.ofInstant(nowFn(), zoneFn());
}

/** Today in the device's time zone. */
export function today(): LocalDate {
  return nowLocal().toLocalDate();
}

/** The device-local time of day now. */
export function nowLocalTime(): LocalTime {
  return nowLocal().toLocalTime();
}

/** Today in UTC (the legacy `dateNowUTC()` the period helpers use). */
export function todayUtc(): LocalDate {
  return LocalDate.ofInstant(nowFn(), ZoneOffset.UTC);
}

/** Now as a UTC date-time (the legacy `timeNowUTC()`). */
export function nowUtc(): LocalDateTime {
  return LocalDateTime.ofInstant(nowFn(), ZoneOffset.UTC);
}

// ---------------------------------------------------------------- safe bounds

export const SafeOffsetDays = 365 * 10;

/**
 * Kotlin starts from `Long.MIN_VALUE` / `Long.MAX_VALUE` epoch millis. Those are neither exact JS numbers nor
 * representable by js-joda (`Instant`/`LocalDateTime` stop at year ±999999, java.time goes to ±1 billion), so the JS
 * `Date` range (±8.64e15 ms) stands in for the Long bounds.
 */
const LONG_MIN_VALUE_MILLIS = -8_640_000_000_000_000;
const LONG_MAX_VALUE_MILLIS = 8_640_000_000_000_000;
const SAFE_OFFSET_SECONDS = SafeOffsetDays * 24 * 60 * 60;

/** The earliest instant the app uses ("all time" from). */
export const INSTANT_MIN_SAFE: Instant = Instant.ofEpochMilli(LONG_MIN_VALUE_MILLIS).plusSeconds(SAFE_OFFSET_SECONDS);

/** The latest instant the app uses ("all time" to). */
export const INSTANT_MAX_SAFE: Instant = Instant.ofEpochMilli(LONG_MAX_VALUE_MILLIS).minusSeconds(SAFE_OFFSET_SECONDS);

// ---------------------------------------------------------------- conversion

/** The instant in the device's time zone; instants beyond `LocalDateTime`'s range clamp to the safe bounds (UTC). */
export function toLocalDateTime(instant: Instant): LocalDateTime {
  try {
    return instant.atZone(zoneFn()).toLocalDateTime();
  } catch (e) {
    if (!(e instanceof DateTimeException)) throw e;
    // overflow of LocalDateTime's MIN/MAX
    return (instant.compareTo(Instant.EPOCH) > 0 ? INSTANT_MAX_SAFE : INSTANT_MIN_SAFE)
      .atZone(ZoneOffset.UTC)
      .toLocalDateTime();
  }
}

/** The instant's device-local date; instants beyond `LocalDate`'s range clamp to the safe bounds (UTC). */
export function toLocalDate(instant: Instant): LocalDate {
  try {
    return instant.atZone(zoneFn()).toLocalDate();
  } catch (e) {
    if (!(e instanceof DateTimeException)) throw e;
    // overflow of LocalDate's MIN/MAX
    return (instant.compareTo(Instant.EPOCH) > 0 ? INSTANT_MAX_SAFE : INSTANT_MIN_SAFE)
      .atZone(ZoneOffset.UTC)
      .toLocalDate();
  }
}

export function toLocalTime(instant: Instant): LocalTime {
  return toLocalDateTime(instant).toLocalTime();
}

/** A device-local date-time as an instant. */
export function toUTC(localDateTime: LocalDateTime): Instant {
  return localDateTime.atZone(zoneFn()).toInstant();
}
