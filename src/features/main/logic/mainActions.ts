/**
 * Main screen logic (Kotlin `MainViewModel`): the start (base currency, backup flag, exchange-rate sync) and creating
 * an account from the new-account sheet (`accountCreator`: account + initial balance transaction).
 */
import { setDataBackupCompleted } from '@fern/core/appContext';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import {
  createAccount as createNewAccount,
  type CreateAccountData,
} from '@fern/features/accounts/logic/accountCreator';
import { syncExchangeRates } from '@fern/features/exchange-rates/logic/syncExchangeRates';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';

/**
 * The base currency Main synced the rates for in this app session (a failed sync is tried again the next time Main is
 * shown). A currency, not a flag: a backup restore / Drive restore replaces the settings with another base currency,
 * whose rates the store doesn't have yet.
 */
let syncedFor: string | null = null;

/**
 * Kotlin `start()`: puts the "data backup completed" flag in the app context, then syncs the exchange rates for the
 * base currency (a failing sync keeps the stored rates). Main runs this each time it is shown (back from any
 * screen); the download and the totals it refreshes made every return slow, so the rates sync once per app start
 * (user decision 2026-10-26), and again when the base currency is another one (a restored backup). A new base currency
 * syncs right away in Settings (`setCurrency`).
 */
export async function startMain(): Promise<void> {
  const baseCurrency = await getBaseCurrency();
  setDataBackupCompleted(prefs.getBoolean(PrefKey.dataBackupCompleted, false));
  if (syncedFor === baseCurrency) return;
  syncedFor = baseCurrency;
  await syncExchangeRates(baseCurrency).catch(() => {
    if (syncedFor === baseCurrency) syncedFor = null;
  });
}

/** Kotlin `createAccount(data)`. */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await createNewAccount(data);
}
