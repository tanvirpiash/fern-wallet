import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TestResourceProvider } from '@ivy/base/resource/TestResourceProvider';
import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import { Instant, LocalDate, LocalDateTime, LocalTime, ZoneOffset } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';
import { R } from '@ivy/R';
import type { DevicePreferences } from '@ivy/ui/time/DevicePreferences';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyTimeFormatter } from './IvyTimeFormatter';

import Style = TimeFormatter.Style;

// NOTE(port): the Hilt binding modules pull the whole UI graph (React Native) into Node; this test doesn't use DI.
// `@ivy/R` is reduced to its strings because the generated drawables/fonts `require()` binary assets.
vi.mock('@ivy/ui/di/IvyUiBindings', () => ({ IvyUiBindings: {} }));
vi.mock('@ivy/domain/di/IvyCoreBindingsModule', () => ({ IvyCoreBindingsModule: {} }));
vi.mock('@ivy/R', async () => ({ R: { string: (await import('@ivy/R/string')).string } }));

describe('IvyTimeFormatterTest', () => {
  const timeProvider = { localDateNow: vi.fn() };
  const converter = { toLocalDateTime: vi.fn() };
  const devicePreferences = {
    locale: vi.fn(() => Locale.ENGLISH),
    is24HourFormat: vi.fn(),
  };

  let formatter: IvyTimeFormatter;

  beforeEach(() => {
    const resourceProvider = new TestResourceProvider();
    resourceProvider.putString(R.string.yesterday, 'Yesterday');
    resourceProvider.putString(R.string.today, 'Today');
    resourceProvider.putString(R.string.tomorrow, 'Tomorrow');
    formatter = new IvyTimeFormatter(
      resourceProvider,
      timeProvider as unknown as TimeProvider,
      converter as unknown as TimeConverter,
      devicePreferences as unknown as DevicePreferences,
    );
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
    timeProvider.localDateNow.mockReturnValue(testCase.today);
    const date = testCase.date;

    // When
    const formatted = formatter.format(date, testCase.style);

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
    timeProvider.localDateNow.mockReturnValue(testCase.today);
    devicePreferences.is24HourFormat.mockReturnValue(testCase.is24HourFormat);
    const date = testCase.date;

    // When
    const formatted = formatter.format(date, testCase.style);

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
    devicePreferences.is24HourFormat.mockReturnValue(testCase.is24HourFormat);
    const time = testCase.time;

    // When
    const formatted = formatter.format(time);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  it.each(Object.entries(DateOnlyTestCases))('validate Instant - formatLocal (date-only) [%s]', (_name, testCase) => {
    // Given
    const instant = Instant.EPOCH;
    converter.toLocalDateTime.mockImplementation((it: Instant) => {
      if (!it.equals(instant)) throw new Error(`unexpected toLocalDateTime(${it})`);
      return testCase.date;
    });
    timeProvider.localDateNow.mockReturnValue(testCase.today);

    // When
    const formatted = formatter.formatLocal(instant, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });

  it.each(Object.entries(DateOnlyTestCases))('validate Instant - formatUtc (date-only) [%s]', (_name, testCase) => {
    // Given
    timeProvider.localDateNow.mockReturnValue(testCase.today);
    const instant = testCase.date.toInstant(ZoneOffset.UTC);

    // When
    const formatted = formatter.formatUtc(instant, testCase.style);

    // Then
    expect(formatted).toEqual(testCase.expectedFormatted);
  });
});
