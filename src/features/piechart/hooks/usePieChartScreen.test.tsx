/**
 * Highlighting a category keeps the order (by amount): moving it to the top (Kotlin) also moved its slice in the
 * chart, which was confusing (user 2026-10-28).
 */
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAppContext } from '@fern/core/appContext';
import { queryClient } from '@fern/core/query';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { seedWallet } from '../../../../test/featureFixtures';
import { routerStub } from '../../../../test/stubs/expo-router';
import { usePieChartScreen } from './usePieChartScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Screen = ReturnType<typeof usePieChartScreen>;
let renderer: ReactTestRenderer | null = null;

async function render(): Promise<() => Screen> {
  let latest!: Screen;
  const screen = { type: TransactionType.EXPENSE, accountList: [], filterExcluded: true, transactions: [] };
  function Probe({ onRender }: { onRender: (state: Screen) => void }): ReactNode {
    onRender(usePieChartScreen(screen as never));
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() => expect(latest.loading).toBe(false));
  return () => latest;
}

const names = (screen: Screen) => screen.categoryAmounts.map((it) => it.category?.name ?? 'Unspecified');

describe('usePieChartScreen', () => {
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

  it('a highlighted category keeps its place (the list and the chart stay by amount)', async () => {
    const screen = await render();
    expect(names(screen())).toEqual(['Food', 'Unspecified', 'Car']);
    const car = screen().categoryAmounts.find((it) => it.category?.name === 'Car')!.category;

    await act(async () => screen().clickCategory(car));
    expect(screen().selectedCategory).toBe(car);
    expect(names(screen())).toEqual(['Food', 'Unspecified', 'Car']);

    await act(async () => screen().clickCategory(car));
    expect(screen().selectedCategory).toBeNull();
    expect(names(screen())).toEqual(['Food', 'Unspecified', 'Car']);
  });
});
