import * as fc from 'fast-check';
import { Instant, LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { afterEach, describe, expect, it } from 'vitest';
import { epochDays, resetClock, setClock, toLocalDate, toLocalDateTime, toUTC } from './clock';

// region Kotest Arbs
/** Kotest `Arb.zoneOffset()`: any offset in -18:00..+18:00 (second precision). */
const arbZoneOffset = fc.integer({ min: -18 * 3600, max: 18 * 3600 }).map((s) => ZoneOffset.ofTotalSeconds(s));

/** Kotest `Arb.localDateTime()`: 1970-01-01T00:00 .. 2030-12-31T23:59 (defaults). */
const arbLocalDateTime = fc
  .record({
    second: fc.integer({
      min: LocalDateTime.of(1970, 1, 1, 0, 0).toEpochSecond(ZoneOffset.UTC),
      max: LocalDateTime.of(2030, 12, 31, 23, 59).toEpochSecond(ZoneOffset.UTC),
    }),
    nano: fc.integer({ min: 0, max: 999_999_999 }),
  })
  .map(({ second, nano }) => LocalDateTime.ofEpochSecond(second, nano, ZoneOffset.UTC));

function arbInstantBetween(min: Instant, max: Instant): fc.Arbitrary<Instant> {
  return fc
    .record({
      second: fc.integer({ min: min.epochSecond(), max: max.epochSecond() }),
      nano: fc.integer({ min: 0, max: 999_999_999 }),
    })
    .map(({ second, nano }) => Instant.ofEpochSecond(second, nano))
    .filter((it) => !it.isBefore(min) && !it.isAfter(max));
}

/** Kotest `Arb.instant()`: Instant.MIN..Instant.MAX with MIN/MAX as edge cases. */
const arbInstant = fc.oneof(fc.constantFrom(Instant.MIN, Instant.MAX), arbInstantBetween(Instant.MIN, Instant.MAX));

/**
 * Kotest `Arb.instant().removeEdgecases()`.
 * NOTE(port): java.time's Instant range (±1e9 years) exceeds LocalDateTime's by ~1 year, so a uniform Kotest sample
 * practically never overflows. js-joda's Instant (±1,000,000 years) exceeds its LocalDateTime (±999,999 years) by a
 * much larger share, and fast-check biases toward the bounds, so the round-trip samples are kept inside the
 * LocalDateTime range (minus a day for the ±18h offsets) to test the same thing without overflow-induced flakes.
 */
const arbInstantNoEdgecases = fc.noBias(
  arbInstantBetween(
    LocalDateTime.MIN.plusDays(1).toInstant(ZoneOffset.UTC),
    LocalDateTime.MAX.minusDays(1).toInstant(ZoneOffset.UTC),
  ),
);
// endregion

/** Kotlin `StandardTimeConverterPropertyTest` over the app clock. */
describe('clock: conversion properties', () => {
  afterEach(resetClock);

  it('LocalDateTime to Instant and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbLocalDateTime, (zone, original) => {
        // Given
        setClock({ zone });

        // When
        const transformed = toLocalDateTime(toUTC(original));

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDateTime and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstantNoEdgecases, (zone, original) => {
        // Given
        setClock({ zone });

        // When
        const transformed = toUTC(toLocalDateTime(original));

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDate and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstantNoEdgecases, (zone, original) => {
        // Given
        setClock({ zone });

        // When
        const originalLocalDateTime = toLocalDateTime(original);
        const transformed = toUTC(toLocalDate(original).atTime(originalLocalDateTime.toLocalTime()));

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDateTime does not crash on edge-cases', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstant, (zone, original) => {
        // Given
        setClock({ zone });

        // When
        toUTC(toLocalDateTime(original));

        // Then
        // No crashes
      }),
    );
  });

  it('Instant to LocalDate does not crash on edge-cases', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstant, (zone, original) => {
        // Given
        setClock({ zone });

        // When
        const originalLocalDateTime = toLocalDateTime(original);
        toUTC(toLocalDate(original).atTime(originalLocalDateTime.toLocalTime()));

        // Then
        // No crashes
      }),
    );
  });
});

describe('epochDays', () => {
  afterEach(() => resetClock());

  it("is toLocalDate's epoch day in any zone, around DST changes and beyond the fast path's range", () => {
    const zones = [
      'UTC',
      'America/New_York',
      'Europe/Berlin',
      'Asia/Dhaka',
      'Australia/Lord_Howe',
      'Pacific/Kiritimati',
    ];
    const instant = fc.oneof(
      arbInstantBetween(Instant.parse('1900-01-01T00:00:00Z'), Instant.parse('2100-01-01T00:00:00Z')),
      fc.integer({ min: -8.7e12, max: 8.7e12 }).map((s) => Instant.ofEpochSecond(s)),
      fc.constantFrom(Instant.parse('2024-03-10T06:59:59Z'), Instant.parse('2024-03-10T07:00:00Z'), Instant.EPOCH),
    );
    fc.assert(
      fc.property(fc.constantFrom(...zones), fc.array(instant, { maxLength: 20 }), (zoneId, instants) => {
        setClock({ zone: ZoneId.of(zoneId) });
        const dayOf = epochDays();
        return instants.every((it) => dayOf(it) === toLocalDate(it).toEpochDay());
      }),
      { numRuns: 500 },
    );
  });
});
