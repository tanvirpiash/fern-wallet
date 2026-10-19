import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';

/** @Immutable */
export interface BalanceState {
  readonly period: TimePeriod;
  readonly baseCurrencyCode: string;
  readonly currentBalance: number;
  readonly plannedPaymentsAmount: number;
  readonly balanceAfterPlannedPayments: number;
}

export function BalanceState(p: BalanceState): BalanceState {
  return p;
}
