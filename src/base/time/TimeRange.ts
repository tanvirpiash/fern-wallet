import { Instant } from '@ivy/java/time';

export const SafeOffsetDays = 365 * 10;

/**
 * NOTE(port): Kotlin starts from `Long.MIN_VALUE` / `Long.MAX_VALUE` epoch millis. Those are neither exact JS
 * numbers nor representable by js-joda (`Instant`/`LocalDateTime` stop at year ±999999, java.time goes to
 * ±1 billion), so the JS `Date` range (±8.64e15 ms) stands in for the Long bounds.
 */
const LONG_MIN_VALUE_MILLIS = -8_640_000_000_000_000;
const LONG_MAX_VALUE_MILLIS = 8_640_000_000_000_000;

/** `TimeUnit.DAYS.toSeconds(days)` */
function daysToSeconds(days: number): number {
  return days * 24 * 60 * 60;
}

/** NOTE(port): Kotlin `val … get() =` — `Instant` is immutable, so computing it once is equivalent. */
export const INSTANT_MIN_SAFE: Instant = Instant.ofEpochMilli(LONG_MIN_VALUE_MILLIS).plusSeconds(
  daysToSeconds(SafeOffsetDays),
);

export const INSTANT_MAX_SAFE: Instant = Instant.ofEpochMilli(LONG_MAX_VALUE_MILLIS).minusSeconds(
  daysToSeconds(SafeOffsetDays),
);
