/**
 * The app-wide selected period: the screens that show it (Home, an account / category, Balance) store a period chosen
 * in the period chooser, so the others open with it; the chooser itself stores nothing (the report filter's period
 * stays the report's — Home opened on the report's "last year" after an export: `src/fern/components/period.test.tsx`).
 */
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetAppContext, useAppContext } from '@fern/core/appContext';
import { queryClient } from '@fern/core/query';
import { LastNTimeRange, TimePeriod } from '@fern/core/time/period';
import { useBalanceScreen } from '@fern/features/balance/hooks/useBalanceScreen';
import { useHomeScreen } from '@fern/features/home/hooks/useHomeScreen';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import { useTransactionsScreen } from '@fern/features/transactions/hooks/useTransactionsScreen';
import { closeInMemoryDatabase } from './db/inMemoryDb';
import { seedWallet, USD_ACCOUNT } from './featureFixtures';
import { routerStub } from './stubs/expo-router';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renderer: ReactTestRenderer | null = null;

/** Renders `useScreen` and returns its latest result. */
async function render<T>(useScreen: () => T): Promise<() => T> {
  let latest!: T;
  function Probe({ onRender }: { onRender: (screen: T) => void }): ReactNode {
    onRender(useScreen());
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(screen) => (latest = screen)} />
      </QueryClientProvider>,
    );
  });
  return () => latest;
}

const lastYear = TimePeriod({ lastNRange: LastNTimeRange({ periodN: 1, periodType: IntervalType.YEAR }) });
const transactionsTarget = {
  accountId: USD_ACCOUNT,
  categoryId: null,
  unspecifiedCategory: null,
  accountIdFilterList: [],
  transactions: [],
};

describe('a period chosen on a screen that shows the app-wide period becomes it', () => {
  beforeEach(async () => {
    routerStub.reset();
    queryClient.clear();
    resetAppContext();
    await seedWallet();
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it.each([
    ['Home', () => useHomeScreen()],
    ['an account', () => useTransactionsScreen(transactionsTarget)],
    ['Balance', () => useBalanceScreen()],
  ] as const)('%s', async (_name, useScreen) => {
    const screen = await render<{ setPeriod: (period: TimePeriod) => void; period: TimePeriod | null }>(useScreen);
    await act(async () => screen().setPeriod(lastYear));
    expect(useAppContext.getState().selectedPeriod).toBe(lastYear);
    expect(screen().period).toBe(lastYear);
  });
});
