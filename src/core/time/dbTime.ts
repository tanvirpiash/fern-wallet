/**
 * How dates are stored in the database (unchanged from the Kotlin app's Room converters): `LocalDateTime` columns
 * hold the UTC epoch millis of the local date-time; `Instant` columns hold plain epoch millis.
 *
 * The only `LocalDateTime` column is `loans.dateTime`: a wall-clock value, encoded as if it were UTC. It is read and
 * written as that wall clock (never shifted by a zone); see the one-zone rule in `./clock`.
 */
import { Instant, LocalDateTime, ZoneOffset } from '@js-joda/core';

export function localDateTimeToEpochMilli(value: LocalDateTime): number {
  return value.toInstant(ZoneOffset.UTC).toEpochMilli();
}

export function epochMilliToLocalDateTime(ms: number): LocalDateTime {
  return Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDateTime();
}

export function instantToEpochMilli(value: Instant): number {
  return value.toEpochMilli();
}

export function epochMilliToInstant(ms: number): Instant {
  return Instant.ofEpochMilli(ms);
}
