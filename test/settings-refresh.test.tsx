/**
 * Settings that change what other screens show refresh them right away (TanStack Query `meta` invalidation,
 * `@fern/core/query`) — also screens that were open before and are shown again from the query cache.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { LocalDateTime, ZoneId } from '@js-joda/core';
import Storage from 'expo-sqlite/kv-store';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAppContext, updateStartDayOfMonth } from '@fern/core/appContext';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import { resetClock, setClock, toUTC } from '@fern/core/time/clock';
import { useCategoriesScreen } from '@fern/features/categories/hooks/useCategoriesScreen';
import { closeInMemoryDatabase, openInMemoryDatabase } from './db/inMemoryDb';
import { account, category, seed, settings, trn } from './repositoryDataSets';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function mount<T>(useScreen: () => T): Promise<{ current: () => T }> {
  let latest!: T;
  function Probe({ onRender }: { onRender: (screen: T) => void }): null {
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
  return { current: () => latest };
}

async function unmount(): Promise<void> {
  await act(async () => renderer?.unmount());
  renderer = null;
}

const NOW = LocalDateTime.of(2026, 10, 20, 12, 0);

describe('settings changes refresh the screens that depend on them', () => {
  beforeEach(async () => {
    setClock({ zone: ZoneId.of('Asia/Dhaka') });
    setClock({ now: toUTC(NOW) });
    await openInMemoryDatabase();
    connectQueryInvalidation();
    queryClient.clear();
    Storage.clearSync();
    resetAppContext();
    await seed({
      name: 'categories',
      settings: [settings('USD')],
      accounts: [account('usd')],
      categories: [category('food')],
      tags: [],
      associations: [],
      // Oct 10: in "this month" from the 1st (Oct 1–31), not from the 15th (Oct 15–Nov 14)
      transactions: [
        trn('t1', { categoryId: 'food', amount: 7, dateTime: toUTC(LocalDateTime.of(2026, 10, 10, 9, 0)) }),
      ],
      rates: [],
    });
  });
  afterEach(async () => {
    await unmount();
    closeInMemoryDatabase();
    resetClock();
  });

  it("Categories: this month's numbers follow the start day of the month (shown again from the cache)", async () => {
    let screen = await mount(useCategoriesScreen);
    await vi.waitFor(() => expect(screen.current().categories[0]?.monthlyExpenses).toBe(7));
    await unmount();

    updateStartDayOfMonth(15);
    screen = await mount(useCategoriesScreen);
    await vi.waitFor(() => expect(screen.current().categories[0]?.monthlyExpenses).toBe(0));
  });
});
