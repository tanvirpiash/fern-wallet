/**
 * Balance screen state (Kotlin `BalanceViewModel`): the period shown and its numbers; actions to pick a period and to
 * step a month back / ahead. Stepping ahead also counts the months ahead, which multiplies the planned payments
 * (Kotlin `numberOfMonthsAhead`).
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { useRef, useState } from 'react';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { fetchAccountBalances } from '@fern/features/accounts/hooks/accountBalancesQuery';
import { RATES_IN_USE_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import type { TimePeriod } from '@fern/core/time/period';
import { setSelectedPeriod, useAppContext } from '@fern/core/appContext';
import { loadBalance, selectedPeriod, stepMonth } from '../logic/balance';
import { PrefKey } from '@fern/core/storage/prefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const BALANCE_SETTINGS: readonly string[] = [PrefKey.startDateOfMonth];

/** One Kotlin `start(timePeriod)`: the period and the months-ahead count at that moment. */
interface Start {
  readonly seq: number;
  readonly period: TimePeriod;
  readonly numberOfMonthsAhead: number;
}

export function useBalanceScreen() {
  const numberOfMonthsAhead = useRef(1);
  // subscribed: read from the store during render, the compiled hook kept the value it had when the screen opened
  const startDayOfMonth = useAppContext((s) => s.startDayOfMonth);
  const [start, setStart] = useState<Start>(() => ({ seq: 0, period: selectedPeriod(), numberOfMonthsAhead: 1 }));
  const data = useScreenQuery({
    queryKey: ['balance', start.seq],
    meta: {
      tables: [ACCOUNTS_TABLE, TRANSACTIONS_TABLE, RATES_IN_USE_TABLE, SETTINGS_TABLE],
      settings: BALANCE_SETTINGS,
      now: true,
    },
    queryFn: async () => loadBalance(start.period, start.numberOfMonthsAhead, await fetchAccountBalances()),
    placeholderData: (previous) => previous,
  }).data;

  const restart = (period: TimePeriod): void =>
    setStart((current) => ({ seq: current.seq + 1, period, numberOfMonthsAhead: numberOfMonthsAhead.current }));

  const step = (increment: number): void => {
    numberOfMonthsAhead.current += increment;
    const period = stepMonth(start.period, increment);
    if (period != null) restart(period);
  };

  return {
    period: start.period,
    startDayOfMonth,
    baseCurrencyCode: data?.baseCurrencyCode ?? '',
    currentBalance: data?.currentBalance ?? 0.0,
    plannedPaymentsAmount: data?.plannedPaymentsAmount ?? 0.0,
    balanceAfterPlannedPayments: data?.balanceAfterPlannedPayments ?? 0.0,
    /** currencies left out of the numbers (no exchange rate) */
    missingCurrencies: data?.missingCurrencies ?? [],
    /** the period chooser: Balance shows the app-wide period, so the chosen one becomes it */
    setPeriod: (period: TimePeriod) => {
      setSelectedPeriod(period);
      restart(period);
    },
    nextMonth: () => step(1),
    previousMonth: () => step(-1),
  };
}
