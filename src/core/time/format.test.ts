import { LocalDate, LocalDateTime, LocalTime, ZoneOffset } from '@js-joda/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Locale } from '@ivy/core/i18n/locale';
import { resetClock, setClock } from './clock';
import {
  formatDateTime,
  formatInstant,
  formatInstantUtc,
  formatTime,
  setUses24HourClock,
  type DateStyle,
} from './format';

/** Kotlin `IvyTimeFormatterTest` over the plain formatting functions (today / zone / 12-24h pinned per case). */
describe('format', () => {
  const Style = {
    DateOnly: ({ includeWeekDay }: { includeWeekDay: boolean }): DateStyle => ({ weekDay: includeWeekDay }),
    DateAndTime: ({ includeWeekDay }: { includeWeekDay: boolean }): DateStyle => ({
      weekDay: includeWeekDay,
      time: true,
    }),
  };
  /** "today" is `date` at noon in UTC */
  const pinToday = (date: LocalDate): void =>
    setClock({ now: date.atTime(12, 0).toInstant(ZoneOffset.UTC), zone: ZoneOffset.UTC });

  const defaultLocale = Locale.getDefault();
  beforeAll(() => Locale.setDefault(Locale.ENGLISH));
  afterAll(() => Locale.setDefault(defaultLocale));
  afterEach(() => {
    resetClock();
    setUses24HourClock(null);
  });

  const DateOnlyTestCases = {
    WITH_WEEK_DAY__TODAY: {
      date: LocalDateTime.of(2021, 1, 1, 0, 0),
      style: Style.DateOnly({ includeWeekDay: true }),
      today: LocalDate.of(2021, 1, 1),
      expectedFormatted: 'Today, Jan 1',
    },
    WITH_WEEK_DAY__YESTERDAY: {
      date: LocalDateTime.of(2021, 2, 23, 0, 0),
      style: Style.DateOnly({ includeWeekDay: true }),
      today: LocalDate.of(2021, 2, 24),
      expectedFormatted: 'Yesterday, Feb 23',
    },
    WITH_WEEK_DAY__TOMORROW: {
      date: LocalDateTime.of(2021, 9, 8, 0, 0),
      style: Style.DateOnly({ includeWeekDay: true }),
      today: LocalDate.of(2021, 9, 7),
      expectedFormatted: 'Tomorrow, Sep 8',
    },
    WITH_WEEK_DAY__NON_RELATIVE: {
      date: LocalDateTime.of(2024, 8, 29, 0, 0),
      style: Style.DateOnly({ includeWeekDay: true }),
      today: LocalDate.of(2024, 8, 7),
      expectedFormatted: 'Thu, Aug 29',
    },
    WITH_WEEK_DAY__DIFFERENT_YEAR: {
      date: LocalDateTime.of(2024, 8, 29, 0, 0),
      style: Style.DateOnly({ includeWeekDay: true }),
      today: LocalDate.of(2023, 8, 7),
      expectedFormatted: 'Thu, Aug 29 2024',
    },
    NO_WEEK_DAY__TODAY: {
      date: LocalDateTime.of(2021, 1, 1, 0, 0),
      style: Style.DateOnly({ includeWeekDay: false }),
      today: LocalDate.of(2021, 1, 1),
      expectedFormatted: 'Jan 1',
    },
    NO_WEEK_DAY__YESTERDAY: {
      date: LocalDateTime.of(2021, 2, 23, 0, 0),
      style: Style.DateOnly({ includeWeekDay: false }),
      today: LocalDate.of(2021, 2, 24),
      expectedFormatted: 'Feb 23',
    },
    NO_WEEK_DAY__TOMORROW: {
      date: LocalDateTime.of(2021, 9, 8, 0, 0),
      style: Style.DateOnly({ includeWeekDay: false }),
      today: LocalDate.of(2021, 9, 7),
      expectedFormatted: 'Sep 8',
    },
    NO_WEEK_DAY__NON_RELATIVE: {
      date: LocalDateTime.of(2024, 8, 29, 0, 0),
      style: Style.DateOnly({ includeWeekDay: false }),
      today: LocalDate.of(2024, 8, 7),
      expectedFormatted: 'Aug 29',
    },
    NO_WEEK_DAY__DIFFERENT_YEAR: {
      date: LocalDateTime.of(2024, 8, 29, 0, 0),
      style: Style.DateOnly({ includeWeekDay: false }),
      today: LocalDate.of(2023, 8, 7),
      expectedFormatted: 'Aug 29 2024',
    },
  };

  it.each(Object.entries(DateOnlyTestCases))('validate date-only formatting [%s]', (_name, testCase) => {
    // Given
    pinToday(testCase.today);
    const date = testCase.date;

    // When
    const formatted = formatDateTime(date, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  const DateAndTimeTestCases = {
    TODAY_24H_FORMAT: {
      date: LocalDateTime.of(2021, 1, 1, 12, 30),
      style: Style.DateAndTime({ includeWeekDay: true }),
      today: LocalDate.of(2021, 1, 1),
      is24HourFormat: true,
      expectedFormatted: 'Today, Jan 1 12:30',
    },
    TODAY_AM_PM_FORMAT: {
      date: LocalDateTime.of(2021, 1, 1, 12, 30),
      style: Style.DateAndTime({ includeWeekDay: true }),
      today: LocalDate.of(2021, 1, 1),
      is24HourFormat: false,
      expectedFormatted: 'Today, Jan 1 12:30 PM',
    },
    NEW_YEAR_EVE_AM_PM: {
      date: LocalDateTime.of(2021, 12, 31, 23, 59),
      style: Style.DateAndTime({ includeWeekDay: true }),
      today: LocalDate.of(2022, 1, 1),
      is24HourFormat: false,
      expectedFormatted: 'Yesterday, Dec 31 2021 11:59 PM',
    },
    NEW_YEAR_EVE_24H: {
      date: LocalDateTime.of(2021, 12, 31, 23, 59),
      style: Style.DateAndTime({ includeWeekDay: true }),
      today: LocalDate.of(2022, 1, 1),
      is24HourFormat: true,
      expectedFormatted: 'Yesterday, Dec 31 2021 23:59',
    },
    RANDOM_DAY_7AM: {
      date: LocalDateTime.of(2023, 5, 4, 7, 20),
      style: Style.DateAndTime({ includeWeekDay: false }),
      today: LocalDate.of(2023, 1, 1),
      is24HourFormat: false,
      expectedFormatted: 'May 4 7:20 AM',
    },
  };

  it.each(Object.entries(DateAndTimeTestCases))('validate date and time formatting [%s]', (_name, testCase) => {
    // Given
    pinToday(testCase.today);
    setUses24HourClock(testCase.is24HourFormat);
    const date = testCase.date;

    // When
    const formatted = formatDateTime(date, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  const TimeFormattingTestCase = {
    H24_7_30: {
      time: LocalTime.of(7, 30),
      is24HourFormat: true,
      expectedFormatted: '07:30',
    },
    H24_19_30: {
      time: LocalTime.of(19, 30),
      is24HourFormat: true,
      expectedFormatted: '19:30',
    },
    AM_7_30: {
      time: LocalTime.of(7, 30),
      is24HourFormat: false,
      expectedFormatted: '7:30 AM',
    },
    PM_7_30: {
      time: LocalTime.of(19, 30),
      is24HourFormat: false,
      expectedFormatted: '7:30 PM',
    },
  };

  it.each(Object.entries(TimeFormattingTestCase))('validate time formatting [%s]', (_name, testCase) => {
    // Given
    setUses24HourClock(testCase.is24HourFormat);
    const time = testCase.time;

    // When
    const formatted = formatTime(time);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  it.each(Object.entries(DateOnlyTestCases))('validate Instant - formatLocal (date-only) [%s]', (_name, testCase) => {
    // Given: the device zone is UTC+3 and the instant is the case's local date-time there
    pinToday(testCase.today);
    setClock({ zone: ZoneOffset.ofHours(3) });
    const instant = testCase.date.toInstant(ZoneOffset.ofHours(3));

    // When
    const formatted = formatInstant(instant, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  it.each(Object.entries(DateOnlyTestCases))('validate Instant - formatUtc (date-only) [%s]', (_name, testCase) => {
    // Given
    pinToday(testCase.today);
    const instant = testCase.date.toInstant(ZoneOffset.UTC);

    // When
    const formatted = formatInstantUtc(instant, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });
});
