import * as fc from 'fast-check';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Instant, LocalDateTime, ZoneOffset } from '@ivy/java/time';
import type { TimeConverter } from '../TimeConverter';
import type { TimeProvider } from '../TimeProvider';
import { StandardTimeConverter } from './StandardTimeConverter';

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

describe('StandardTimeConverterPropertyTest', () => {
  const timeProvider = { getZoneId: vi.fn() } as unknown as TimeProvider & {
    getZoneId: ReturnType<typeof vi.fn>;
  };

  let converter: TimeConverter;

  beforeEach(() => {
    converter = new StandardTimeConverter(timeProvider);
  });

  it('LocalDateTime to Instant and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbLocalDateTime, (zone, original) => {
        // Given
        timeProvider.getZoneId.mockReturnValue(zone);

        // When
        const transformed = converter.toLocalDateTime(converter.toUTC(original));

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDateTime and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstantNoEdgecases, (zone, original) => {
        // Given
        timeProvider.getZoneId.mockReturnValue(zone);

        // When
        const transformed = converter.toUTC(converter.toLocalDateTime(original));

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDate and backwards', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstantNoEdgecases, (zone, original) => {
        // Given
        timeProvider.getZoneId.mockReturnValue(zone);

        // When
        const originalLocalDateTime = converter.toLocalDateTime(original);
        const transformed = converter.toUTC(
          converter.toLocalDate(original).atTime(originalLocalDateTime.toLocalTime()),
        );

        // Then
        expect(transformed).toEqual(original);
      }),
    );
  });

  it('Instant to LocalDateTime does not crash on edge-cases', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstant, (zone, original) => {
        // Given
        timeProvider.getZoneId.mockReturnValue(zone);

        // When
        converter.toUTC(converter.toLocalDateTime(original));

        // Then
        // No crashes
      }),
    );
  });

  it('Instant to LocalDate does not crash on edge-cases', () => {
    fc.assert(
      fc.property(arbZoneOffset, arbInstant, (zone, original) => {
        // Given
        timeProvider.getZoneId.mockReturnValue(zone);

        // When
        const originalLocalDateTime = converter.toLocalDateTime(original);
        converter.toUTC(converter.toLocalDate(original).atTime(originalLocalDateTime.toLocalTime()));

        // Then
        // No crashes
      }),
    );
  });
});
