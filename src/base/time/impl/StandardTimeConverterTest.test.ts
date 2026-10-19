import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Instant, LocalDate, LocalDateTime, ZoneOffset } from '@ivy/java/time';
import type { TimeConverter } from '../TimeConverter';
import type { TimeProvider } from '../TimeProvider';
import { StandardTimeConverter } from './StandardTimeConverter';

describe('StandardTimeConverterTest', () => {
  const timeProvider = { getZoneId: vi.fn() } as unknown as TimeProvider & {
    getZoneId: ReturnType<typeof vi.fn>;
  };

  let converter: TimeConverter;

  beforeEach(() => {
    converter = new StandardTimeConverter(timeProvider);
  });

  // region Instant -> LocalDateTime
  const InstantToLocalDateTimeTestCase = {
    // Standard cases
    UTC: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.UTC,
      expectedLocal: LocalDateTime.of(2024, 8, 4, 12, 0),
    },
    UTC_PLUS_ONE: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(1),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 13, 0),
    },
    UTC_MINUS_SEVEN: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-7),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 5, 0),
    },
    UTC_PLUS_FIVE_THIRTY: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHoursMinutes(5, 30),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 17, 30),
    },
    UTC_MINUS_THREE: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-3),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 9, 0),
    },

    // Date change cases
    UTC_PLUS_14: {
      instant: Instant.parse('2024-08-04T23:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(14),
      expectedLocal: LocalDateTime.of(2024, 8, 5, 13, 0),
    },
    UTC_MINUS_12: {
      instant: Instant.parse('2024-08-04T00:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-12),
      expectedLocal: LocalDateTime.of(2024, 8, 3, 12, 0),
    },

    // Edge cases
    UTC_23_59: {
      instant: Instant.parse('2024-08-04T23:59:00Z'),
      zoneOffset: ZoneOffset.UTC,
      expectedLocal: LocalDateTime.of(2024, 8, 4, 23, 59),
    },
    UTC_PLUS_ONE_23_59: {
      instant: Instant.parse('2024-08-04T22:59:00Z'),
      zoneOffset: ZoneOffset.ofHours(1),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 23, 59),
    },
    UTC_MINUS_ONE_00_00: {
      instant: Instant.parse('2024-08-04T01:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-1),
      expectedLocal: LocalDateTime.of(2024, 8, 4, 0, 0),
    },
    UTC_00_00: {
      instant: Instant.parse('2024-08-04T00:00:00Z'),
      zoneOffset: ZoneOffset.UTC,
      expectedLocal: LocalDateTime.of(2024, 8, 4, 0, 0),
    },
    UTC_24_00: {
      instant: Instant.parse('2024-08-03T00:00:00Z'),
      zoneOffset: ZoneOffset.UTC,
      expectedLocal: LocalDateTime.of(2024, 8, 3, 0, 0),
    },
  };

  it.each(Object.entries(InstantToLocalDateTimeTestCase))(
    'validate Instant (UTC) to LocalDateTime [%s]',
    (_name, testCase) => {
      // Given
      const instant = testCase.instant;
      timeProvider.getZoneId.mockReturnValue(testCase.zoneOffset);

      // When
      const local = converter.toLocalDateTime(instant);

      // Then
      expect(local).toEqual(testCase.expectedLocal);
    },
  );
  // endregion

  // region Instant -> LocalDate
  const InstantToLocalDateTestCase = {
    // Standard cases
    UTC: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.UTC,
      expectedLocalDate: LocalDate.of(2024, 8, 4),
    },
    UTC_PLUS_ONE: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(1),
      expectedLocalDate: LocalDate.of(2024, 8, 4),
    },
    UTC_MINUS_SEVEN: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-7),
      expectedLocalDate: LocalDate.of(2024, 8, 4),
    },
    UTC_PLUS_FIVE_THIRTY: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHoursMinutes(5, 30),
      expectedLocalDate: LocalDate.of(2024, 8, 4),
    },
    UTC_MINUS_THREE: {
      instant: Instant.parse('2024-08-04T12:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-3),
      expectedLocalDate: LocalDate.of(2024, 8, 4),
    },

    // Date change cases
    UTC_PLUS_14: {
      instant: Instant.parse('2024-08-04T23:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(14),
      expectedLocalDate: LocalDate.of(2024, 8, 5),
    },
    UTC_MINUS_12: {
      instant: Instant.parse('2024-08-04T00:00:00Z'),
      zoneOffset: ZoneOffset.ofHours(-12),
      expectedLocalDate: LocalDate.of(2024, 8, 3),
    },
  };

  it.each(Object.entries(InstantToLocalDateTestCase))('validate Instant (UTC) to LocalDate [%s]', (_name, testCase) => {
    // Given
    const instant = testCase.instant;
    timeProvider.getZoneId.mockReturnValue(testCase.zoneOffset);

    // When
    const localDate = converter.toLocalDate(instant);

    // Then
    expect(localDate).toEqual(testCase.expectedLocalDate);
  });
  // endregion

  // region LocalDateTime -> Instant
  const LocalDateTimeToUTCTestCase = {
    // Standard cases
    UTC: {
      localDateTime: LocalDateTime.of(2024, 8, 4, 12, 0),
      zoneOffset: ZoneOffset.UTC,
      expectedInstant: Instant.parse('2024-08-04T12:00:00Z'),
    },
    UTC_PLUS_ONE: {
      localDateTime: LocalDateTime.of(2024, 8, 4, 13, 0),
      zoneOffset: ZoneOffset.ofHours(1),
      expectedInstant: Instant.parse('2024-08-04T12:00:00Z'),
    },
    UTC_MINUS_SEVEN: {
      localDateTime: LocalDateTime.of(2024, 8, 4, 5, 0),
      zoneOffset: ZoneOffset.ofHours(-7),
      expectedInstant: Instant.parse('2024-08-04T12:00:00Z'),
    },
    UTC_PLUS_FIVE_THIRTY: {
      localDateTime: LocalDateTime.of(2024, 8, 4, 17, 30),
      zoneOffset: ZoneOffset.ofHoursMinutes(5, 30),
      expectedInstant: Instant.parse('2024-08-04T12:00:00Z'),
    },
    UTC_MINUS_THREE: {
      localDateTime: LocalDateTime.of(2024, 8, 4, 9, 0),
      zoneOffset: ZoneOffset.ofHours(-3),
      expectedInstant: Instant.parse('2024-08-04T12:00:00Z'),
    },

    // Date change cases
    UTC_PLUS_14: {
      localDateTime: LocalDateTime.of(2024, 8, 5, 13, 0),
      zoneOffset: ZoneOffset.ofHours(14),
      expectedInstant: Instant.parse('2024-08-04T23:00:00Z'),
    },
    UTC_MINUS_12: {
      localDateTime: LocalDateTime.of(2024, 8, 3, 12, 0),
      zoneOffset: ZoneOffset.ofHours(-12),
      expectedInstant: Instant.parse('2024-08-04T00:00:00Z'),
    },
  };

  it.each(Object.entries(LocalDateTimeToUTCTestCase))(
    'validate LocalDateTime to Instant (UTC) [%s]',
    (_name, testCase) => {
      // Given
      const localDateTime = testCase.localDateTime;
      timeProvider.getZoneId.mockReturnValue(testCase.zoneOffset);

      // When
      const instant = converter.toUTC(localDateTime);

      // Then
      expect(instant).toEqual(testCase.expectedInstant);
    },
  );
  // endregion
});
