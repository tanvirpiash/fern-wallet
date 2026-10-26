/**
 * Home tab actions and the app-wide period (Kotlin `HomeViewModel` events and `start`). Paying / skipping planned
 * payments and the theme switch are shared with the Transactions and Settings features.
 */
import { initSelectedPeriod, initStartDayOfMonth, stepSelectedMonth } from '@fern/core/appContext';
import type { TimePeriod } from '@fern/core/time/period';
import { findAll_LIMIT_1 } from '@fern/features/transactions/data/transactions';
import { findFirst as findSettings, save as saveSettings } from '@fern/features/settings/data/settings';

export { switchTheme } from '@fern/features/settings/logic/settingsActions';
export { payOrGet, skipTransaction, skipTransactions } from '@fern/features/transactions/logic/transactionsActions';

export interface HomePeriod {
  readonly period: TimePeriod;
  readonly startDayOfMonth: number;
}

/**
 * Kotlin `start()`: `StartDayOfMonthAct` (the stored start day → app context) then
 * `initSelectedPeriodInMemory(startDay)` — the current month on the first start, else the app-wide selected period.
 */
export function initHomePeriod(): HomePeriod {
  const startDayOfMonth = initStartDayOfMonth();
  return { period: initSelectedPeriod(startDayOfMonth), startDayOfMonth };
}

/**
 * Kotlin `onSelectNextMonth` / `onSelectPreviousMonth`: the month `increment` months away (stored app-wide), or null
 * when the period isn't a month (custom range, all time…).
 */
export function shiftMonth(period: TimePeriod, increment: number): TimePeriod | null {
  return stepSelectedMonth(period, increment);
}

/** Kotlin `HasTrnsAct`: any (not deleted) transaction, planned ones included. */
export async function hasTransactions(): Promise<boolean> {
  return (await findAll_LIMIT_1()).length !== 0;
}

/**
 * Kotlin `setBuffer`: saves the savings goal. Like the Kotlin `UpdateSettingsAct` (legacy model → new entity), the
 * obsolete sync columns are reset.
 */
export async function setBuffer(newBuffer: number): Promise<void> {
  const settings = await findSettings();
  await saveSettings({ ...settings, bufferAmount: newBuffer, isSynced: false, isDeleted: false });
}
