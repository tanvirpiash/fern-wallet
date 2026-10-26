/**
 * The loans screen's "Add loan" sheet starts at the moment it opens, not when the screen was first shown (a screen
 * left open overnight offered yesterday's date for a new loan).
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { Instant, ZoneId } from '@js-joda/core';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryClient } from '@fern/core/query';
import { resetClock, setClock } from '@fern/core/time/clock';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { useLoansScreen } from './useLoansScreen';

type Screen = ReturnType<typeof useLoansScreen>;

let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (state: Screen) => void }): null {
    onRender(useLoansScreen());
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  return { current: () => latest };
}

describe('useLoansScreen', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
  });
  afterAll(() => closeInMemoryDatabase());
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    resetClock();
  });

  it('reloads when exchange rates change (its totals are converted to the base currency)', async () => {
    await render();
    const tables = queryClient.getQueryCache().find({ queryKey: ['loans'] })?.meta?.tables;
    expect(tables).toContain(EXCHANGE_RATES_TABLE);
  });

  it('a new loan starts now when the sheet opens', async () => {
    const zone = ZoneId.of('Asia/Dhaka');
    setClock({ now: Instant.parse('2024-05-10T17:00:00Z'), zone });
    const screen = await render();
    expect(screen.current().dateTime.toString()).toBe('2024-05-10T17:00:00Z');

    // the next day, the screen still mounted
    const nextDay = Instant.parse('2024-05-11T09:30:00Z');
    setClock({ now: nextDay });
    await act(async () => screen.current().addLoan());
    expect(screen.current().loanModalData?.loan).toBeNull();
    expect(screen.current().dateTime.toString()).toBe(nextDay.toString());
  });
});
