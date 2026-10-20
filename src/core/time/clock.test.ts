import { Instant, LocalDate, LocalDateTime, LocalTime, ZoneOffset } from '@js-joda/core';
import { afterEach, describe, expect, it } from 'vitest';
import {
  INSTANT_MAX_SAFE,
  nowInstant,
  nowLocal,
  nowLocalTime,
  resetClock,
  setClock,
  today,
  todayUtc,
  toLocalDate,
  toLocalDateTime,
  toLocalTime,
  toUTC,
  zone,
} from './clock';

/** Kotlin `StandardTimeConverterTest` (+ `DeviceTimeProviderTest`) over the app clock. */
describe('clock: local <-> UTC conversion', () => {
  afterEach(resetClock);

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
      setClock({ zone: testCase.zoneOffset });

      // When
      const local = toLocalDateTime(instant);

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
    setClock({ zone: testCase.zoneOffset });

    // When
    const localDate = toLocalDate(instant);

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
      setClock({ zone: testCase.zoneOffset });

      // When
      const instant = toUTC(localDateTime);

      // Then
      expect(instant).toEqual(testCase.expectedInstant);
    },
  );
  // endregion
});

describe('clock: now', () => {
  afterEach(resetClock);

  it('reads the system clock by default (no crashes)', () => {
    zone();
    nowInstant();
    nowLocal();
    expect(Math.abs(nowInstant().toEpochMilli() - Date.now())).toBeLessThan(1000);
  });

  it('follows a pinned instant and zone', () => {
    setClock({ now: Instant.parse('2024-08-04T23:30:00Z'), zone: ZoneOffset.ofHours(2) });
    expect(nowInstant()).toEqual(Instant.parse('2024-08-04T23:30:00Z'));
    expect(nowLocal()).toEqual(LocalDateTime.of(2024, 8, 5, 1, 30));
    expect(today()).toEqual(LocalDate.of(2024, 8, 5));
    expect(nowLocalTime()).toEqual(LocalTime.of(1, 30));
    expect(todayUtc()).toEqual(LocalDate.of(2024, 8, 4));
  });

  it('accepts a function for "now" and resets to the system clock', () => {
    let ms = 0;
    setClock({ now: () => Instant.ofEpochMilli(ms) });
    ms = 5000;
    expect(nowInstant()).toEqual(Instant.ofEpochMilli(5000));
    resetClock();
    expect(nowInstant().toEpochMilli()).toBeGreaterThan(5000);
  });

  it("toLocalTime is the local date-time's time", () => {
    setClock({ zone: ZoneOffset.ofHoursMinutes(5, 30) });
    expect(toLocalTime(Instant.parse('2024-08-04T12:00:00Z'))).toEqual(LocalTime.of(17, 30));
  });

  it('clamps instants beyond LocalDateTime to the safe bounds', () => {
    setClock({ zone: ZoneOffset.UTC });
    expect(toLocalDateTime(Instant.MAX)).toEqual(INSTANT_MAX_SAFE.atZone(ZoneOffset.UTC).toLocalDateTime());
    expect(toLocalDate(Instant.MAX)).toEqual(INSTANT_MAX_SAFE.atZone(ZoneOffset.UTC).toLocalDate());
  });
});
