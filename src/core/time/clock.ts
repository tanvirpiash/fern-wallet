/**
 * "Now" and the app's time zone (was the Kotlin `TimeProvider` / `TimeConverter` services).
 *
 * ONE ZONE RULE (user decision 2026-10-25, departs from the Kotlin app's UTC quirks): every conversion between an
 * absolute moment (`Instant` / epoch millis) and a calendar date, time of day or day boundary uses `zone()` — the
 * "Time zone" setting (`PrefKey.timeZone`, an IANA id) when set and valid, else the device's zone. "Today", "now"
 * (local), month / period ranges and stepping, date dividers, upcoming / overdue, planned-payment stepping, report
 * grouping, CSV import / export, backup list dates, the 8 PM reminder and every date text go through it. Nothing
 * uses UTC days or the device zone directly.
 *
 * Stored data never shifts (`./dbTime`): `Instant` columns (transactions.dateTime / dueDate / paidForDateTime,
 * planned_payment_rules.startDate, loan_records.dateTime, tags.dateTime) are absolute epoch millis; the one legacy
 * `LocalDateTime` column, `loans.dateTime`, is a wall-clock value encoded as UTC millis — it is read and written as
 * that wall clock (no zone math), shown as is, and only turned into an instant (for the pickers) with `toUTC` in
 * `zone()`. Changing the setting therefore re-labels days, it never rewrites rows.
 *
 *   nowInstant()                   // Instant.now()
 *   today() / nowLocal()           // in zone()
 *   toLocalDateTime(instant)       // instant → date-time in zone() (out-of-range instants clamp to the safe bounds)
 *   toUTC(localDateTime)           // date-time in zone() → instant
 *
 * Tests pin the clock and the zone with `setClock({ now, zone })` (wins over the setting) and undo it with
 * `resetClock()`.
 */
import '@js-joda/timezone';
import { DateTimeException, Instant, LocalDate, LocalDateTime, LocalTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { getCalendars } from 'expo-localization';
import { PrefKey, prefs } from '@fern/core/storage/prefs';

export interface ClockOverride {
  /** a fixed instant, or a function returning "now" */
  readonly now?: Instant | (() => Instant);
  /** the app's time zone (wins over the setting and the device) */
  readonly zone?: ZoneId;
}

const systemNow = (): Instant => Instant.now();

let nowFn: () => Instant = systemNow;
let zoneOverride: ZoneId | null = null;

/** Test seam: pins "now" and/or the time zone (fields left out keep their current value). */
export function setClock(override: ClockOverride): void {
  const { now, zone } = override;
  if (now !== undefined) nowFn = typeof now === 'function' ? now : () => now;
  if (zone !== undefined) zoneOverride = zone;
}

/** Back to the system clock and the app zone (setting, else device). */
export function resetClock(): void {
  nowFn = systemNow;
  zoneOverride = null;
  refreshedDeviceZone = null;
}

// ---------------------------------------------------------------- zone

/** The zone of an IANA id (or offset id), null when the id is blank or unknown. */
export function parseZoneId(id: string | null | undefined): ZoneId | null {
  if (id == null || id.trim() === '') return null;
  try {
    return ZoneId.of(id.trim());
  } catch {
    return null;
  }
}

/**
 * The device zone read again by `refreshDeviceZone()`. js-joda's `ZoneId.systemDefault()` is the zone at app start
 * (`@js-joda/timezone` reads it once when it loads), so a device that moved to another zone needs a fresh read.
 */
let refreshedDeviceZone: ZoneId | null = null;

/** The device's time zone (at app start, or as read again on the last `refreshDeviceZone()`). */
export function deviceZone(): ZoneId {
  return refreshedDeviceZone ?? ZoneId.systemDefault();
}

/** Reads the device's zone from the system again (back in the foreground: the user may have travelled); true when it changed. */
export function refreshDeviceZone(): boolean {
  const before = deviceZone();
  const current = parseZoneId(getCalendars()[0]?.timeZone);
  if (current == null) return false;
  refreshedDeviceZone = current;
  // the same zone may be spelled differently (`Z` / `UTC`)
  return current.normalized().id() !== before.normalized().id();
}

/** The device zone's IANA id for texts ("Asia/Dhaka"); the localization module's id when js-joda only knows "SYSTEM". */
export function deviceZoneId(): string {
  const id = deviceZone().id();
  if (id !== 'SYSTEM') return id;
  return getCalendars()[0]?.timeZone ?? id;
}

/** the setting, read once per change (undefined = not read yet) */
let pinnedCache: { readonly id: string | null; readonly zone: ZoneId | null } | undefined;

prefs.subscribe((key) => {
  if (key === PrefKey.timeZone || key === null) pinnedCache = undefined;
});

function pinned(): { readonly id: string | null; readonly zone: ZoneId | null } {
  if (pinnedCache === undefined) {
    const id = prefs.getString(PrefKey.timeZone, null);
    pinnedCache = { id, zone: parseZoneId(id) };
  }
  return pinnedCache;
}

/** The "Time zone" setting: the pinned zone, or null = follow the device (also for a stored id that isn't valid). */
export function pinnedZone(): ZoneId | null {
  return pinned().zone;
}

/** Pins the app to `id` (an IANA id), or follows the device again (null, blank or an unknown id). */
export function setPinnedZoneId(id: string | null): void {
  const zone = parseZoneId(id);
  if (zone == null) prefs.remove(PrefKey.timeZone);
  else prefs.setString(PrefKey.timeZone, zone.id());
}

/** The app's time zone: the test override, else the "Time zone" setting, else the device's zone. */
export function zone(): ZoneId {
  return zoneOverride ?? pinned().zone ?? deviceZone();
}

// ---------------------------------------------------------------- now

export function nowInstant(): Instant {
  return nowFn();
}

/** Now as a date-time in the app zone. */
export function nowLocal(): LocalDateTime {
  return LocalDateTime.ofInstant(nowFn(), zone());
}

/** Today in the app zone. */
export function today(): LocalDate {
  return nowLocal().toLocalDate();
}

/** The time of day now in the app zone. */
export function nowLocalTime(): LocalTime {
  return nowLocal().toLocalTime();
}

/** Today 00:00 in the app zone, as an instant. */
export function startOfToday(): Instant {
  return toUTC(today().atStartOfDay());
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

/** The instant in the app zone; instants beyond `LocalDateTime`'s range clamp to the safe bounds (UTC). */
export function toLocalDateTime(instant: Instant): LocalDateTime {
  try {
    return instant.atZone(zone()).toLocalDateTime();
  } catch (e) {
    if (!(e instanceof DateTimeException)) throw e;
    // overflow of LocalDateTime's MIN/MAX
    return (instant.compareTo(Instant.EPOCH) > 0 ? INSTANT_MAX_SAFE : INSTANT_MIN_SAFE)
      .atZone(ZoneOffset.UTC)
      .toLocalDateTime();
  }
}

/** The instant's date in the app zone; instants beyond `LocalDate`'s range clamp to the safe bounds (UTC). */
/**
 * The app-zone day of instants as epoch day numbers, for code that dates many instants at once (history grouping):
 * `toLocalDate(instant).toEpochDay()` without building date objects per instant — the zone's offset at the instant
 * added to its epoch seconds (what js-joda does). Outside JS's date range `slow` dates it (`toLocalDate`'s clamping by
 * default).
 */
export function epochDays(slow: (instant: Instant) => LocalDate = toLocalDate): (instant: Instant) => number {
  const rules = zone().rules();
  return (instant) => {
    const seconds = instant.epochSecond();
    if (Math.abs(seconds) > MAX_DATE_SECONDS) return slow(instant).toEpochDay();
    return Math.floor((seconds + rules.offsetOfInstant(instant).totalSeconds()) / 86_400);
  };
}

/** JS's `Date` range in seconds: well inside `LocalDate`'s range and exact in a double. */
const MAX_DATE_SECONDS = 8.64e12;

export function toLocalDate(instant: Instant): LocalDate {
  try {
    return instant.atZone(zone()).toLocalDate();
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

/** A date-time in the app zone as an instant. */
export function toUTC(localDateTime: LocalDateTime): Instant {
  return localDateTime.atZone(zone()).toInstant();
}
