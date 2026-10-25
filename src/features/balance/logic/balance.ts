/**
 * The Balance screen's numbers (Kotlin `BalanceViewModel.start`): the wallet balance now, the planned payments of a
 * period (× the months ahead) and the balance after them. The wallet balance and the planned payments amount are
 * `walletBalance` and `plannedPaymentsAmountFor`.
 */
import { stepSelectedMonth, useAppContext } from '@ivy/core/appContext';
import { missingCurrencies, type MissingRates } from '@ivy/core/money/exchange';
import { walletBalance } from '@ivy/features/accounts/logic/balance';
import { findFirst } from '@ivy/features/settings/data/settings';
import { toRange, type TimePeriod } from '@ivy/core/time/period';
import { plannedPaymentsAmountFor } from '@ivy/features/planned/logic/plannedPayments';

export interface BalanceData {
  readonly baseCurrencyCode: string;
  readonly currentBalance: number;
  readonly plannedPaymentsAmount: number;
  readonly balanceAfterPlannedPayments: number;
  /** currencies left out of the numbers (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

/** The app-wide selected period (what the screen opens with). */
export function selectedPeriod(): TimePeriod {
  return useAppContext.getState().selectedPeriod;
}

/** The "start date of month" setting (month periods start on that day). */
export function startDayOfMonth(): number {
  return useAppContext.getState().startDayOfMonth;
}

/**
 * The month period `increment` months away from `period` (null when `period` isn't a month); it also becomes the
 * app-wide selected period, like Kotlin.
 */
export function stepMonth(period: TimePeriod, increment: number): TimePeriod | null {
  return stepSelectedMonth(period, increment);
}

export async function loadBalance(period: TimePeriod, numberOfMonthsAhead: number): Promise<BalanceData> {
  const baseCurrencyCode = (await findFirst()).currency;
  const missing: MissingRates = new Set();
  const currentBalance = (await walletBalance({ baseCurrency: baseCurrencyCode, missing })).toNumber();

  // + positive if Income > Expenses else - negative
  const range = toRange(period, useAppContext.getState().startDayOfMonth);
  const plannedPayments = await plannedPaymentsAmountFor(range, missing);
  const plannedPaymentsAmount = plannedPayments * (numberOfMonthsAhead >= 0 ? numberOfMonthsAhead : 1.0);

  return {
    baseCurrencyCode,
    currentBalance,
    plannedPaymentsAmount,
    balanceAfterPlannedPayments: currentBalance + plannedPaymentsAmount,
    missingCurrencies: missingCurrencies(missing),
  };
}
