/**
 * The Balance screen's numbers (Kotlin `BalanceViewModel.start`): the wallet balance now, the planned payments of a
 * period (× the months ahead) and the balance after them. The wallet balance and the planned payments amount are
 * `walletBalance` and `plannedPaymentsAmountFor`.
 */
import { stepSelectedMonth, useAppContext } from '@fern/core/appContext';
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import { walletBalance, type AccountBalances } from '@fern/features/accounts/logic/balance';
import { findFirst } from '@fern/features/settings/data/settings';
import { toRange, type TimePeriod } from '@fern/core/time/period';
import { plannedPaymentsAmountFor } from '@fern/features/planned/logic/plannedPayments';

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

export async function loadBalance(
  period: TimePeriod,
  numberOfMonthsAhead: number,
  balances?: AccountBalances,
): Promise<BalanceData> {
  const baseCurrencyCode = (await findFirst()).currency;
  const missing: MissingRates = new Set();
  const currentBalance = (await walletBalance({ baseCurrency: baseCurrencyCode, missing, balances })).toNumber();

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
