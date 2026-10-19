import * as Effect from 'effect/Effect';
import { describe, expect, it, vi } from 'vitest';
import type { Context } from '@ivy/android/content/Context';
import type { Features } from '@ivy/domain/features/Features';
import { Locale } from '@ivy/java/util';
import type { DevicePreferences } from '@ivy/ui/time/DevicePreferences';
import { FormatMoneyUseCase } from './FormatMoneyUseCase';

// NOTE(port): the Hilt binding modules pull the whole UI graph (React Native) into Node; this test doesn't use DI.
vi.mock('@ivy/ui/di/IvyUiBindings', () => ({ IvyUiBindings: {} }));
vi.mock('@ivy/domain/di/IvyCoreBindingsModule', () => ({ IvyCoreBindingsModule: {} }));

describe('FormatMoneyUseCaseTest', () => {
  const features = {} as { showDecimalNumber: unknown };
  const devicePreferences = { locale: vi.fn() };

  const MoneyFormatterTestCase = {
    ENG_SHOW_DECIMAL: {
      amount: 1_000.12,
      showDecimal: true,
      shortenAmount: false,
      locale: Locale.ENGLISH,
      expectedOutput: '1,000.12',
    },
    ENG_HIDE_DECIMAL: {
      amount: 1_000.12,
      showDecimal: false,
      shortenAmount: false,
      locale: Locale.ENGLISH,
      expectedOutput: '1,000',
    },
    GERMAN_SHOW_DECIMAL: {
      amount: 1_000.12,
      showDecimal: true,
      shortenAmount: false,
      locale: Locale.GERMAN,
      expectedOutput: '1.000,12',
    },
    GERMAN_HIDE_DECIMAL: {
      amount: 1_000.12,
      showDecimal: false,
      shortenAmount: false,
      locale: Locale.GERMAN,
      expectedOutput: '1.000',
    },
    ENGLISH_1K_SHORT_AMT: {
      amount: 13_000.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.ENGLISH,
      expectedOutput: '13k',
    },
    ENGLISH_MILLION_SHORT_AMT: {
      amount: 1_233_500.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.ENGLISH,
      expectedOutput: '1.23m',
    },
    ENGLISH_BILLION_SHORT_AMT: {
      amount: 1_233_000_000.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.ENGLISH,
      expectedOutput: '1.23b',
    },
    GERMAN_1K_SHORT_AMT: {
      amount: 13_000.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.GERMAN,
      expectedOutput: '13k',
    },
    GERMAN_MILLION_SHORT_AMT: {
      amount: 1_233_500.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.GERMAN,
      expectedOutput: '1,23m',
    },
    GERMAN_BILLION_SHORT_AMT: {
      amount: 1_233_000_000.1,
      showDecimal: true,
      shortenAmount: true,
      locale: Locale.GERMAN,
      expectedOutput: '1,23b',
    },
  };

  let formatMoneyUseCase: FormatMoneyUseCase;

  it.each(Object.entries(MoneyFormatterTestCase))('validate decimal formatting [%s]', async (_name, testCase) => {
    // given
    const context = {} as Context;
    features.showDecimalNumber = { isEnabled: vi.fn(() => Effect.succeed(testCase.showDecimal)) };
    devicePreferences.locale.mockReturnValue(testCase.locale);
    formatMoneyUseCase = new FormatMoneyUseCase(
      features as unknown as Features,
      devicePreferences as unknown as DevicePreferences,
      context,
    );

    // when
    const result = await Effect.runPromise(formatMoneyUseCase.format(testCase.amount, testCase.shortenAmount));

    // then
    expect(result).toEqual(testCase.expectedOutput);
  });
});
