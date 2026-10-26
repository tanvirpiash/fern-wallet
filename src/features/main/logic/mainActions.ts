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
 * Kotlin `start()`: puts the "data backup completed" flag in the app context, then syncs the exchange rates for the
 * base currency (a failing sync keeps the stored rates).
 */
export async function startMain(): Promise<void> {
  const baseCurrency = await getBaseCurrency();
  setDataBackupCompleted(prefs.getBoolean(PrefKey.dataBackupCompleted, false));
  await syncExchangeRates(baseCurrency).catch(() => undefined);
}

/** Kotlin `createAccount(data)`. */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await createNewAccount(data);
}
