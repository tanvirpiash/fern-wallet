/**
 * Home tab actions and the app-wide period (Kotlin `HomeViewModel` events and `start`). Paying / skipping planned
 * payments and the theme switch are shared with the Transactions and Settings features.
 */
import { appRuntime } from '@ivy/di/AppRuntime';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { incrementMonthPeriod } from '@ivy/legacy/data/model/Month';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { dateNowUTC } from '@ivy/legacy/utils/DateExt';
import { findAll_LIMIT_1 } from '@ivy/features/transactions/data/transactions';
import { findFirst as findSettings, save as saveSettings } from '@ivy/features/settings/data/settings';

export { switchTheme } from '@ivy/features/settings/logic/settingsActions';
export { payOrGet, skipTransaction, skipTransactions } from '@ivy/features/transactions/logic/transactionsActions';

function walletCtx(): IvyWalletCtx {
  return appRuntime().runSync(IvyWalletCtx.Tag) as IvyWalletCtx;
}

export interface HomePeriod {
  readonly period: TimePeriod;
  readonly startDayOfMonth: number;
}

/**
 * Kotlin `start()`: `StartDayOfMonthAct` (the stored start day → app context) then
 * `initSelectedPeriodInMemory(startDay)` — the current month on the first start, else the app-wide selected period.
 */
export function initHomePeriod(): HomePeriod {
  const ctx = walletCtx();
  const startDayOfMonth = prefs.getInt(PrefKey.startDateOfMonth, 1);
  ctx.setStartDayOfMonth(startDayOfMonth);
  return { period: ctx.initSelectedPeriodInMemory(startDayOfMonth), startDayOfMonth };
}

/**
 * Kotlin `onSelectNextMonth` / `onSelectPreviousMonth`: the month `increment` months away (stored app-wide), or null
 * when the period isn't a month (custom range, all time…).
 */
export function shiftMonth(period: TimePeriod, increment: number): TimePeriod | null {
  const month = period.month;
  const year = period.year ?? dateNowUTC().year();
  return month != null ? incrementMonthPeriod(month, walletCtx(), increment, year) : null;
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
