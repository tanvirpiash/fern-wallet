/**
 * Main screen logic (Kotlin `MainViewModel`): the start (base currency, backup flag, exchange-rate sync) and creating
 * an account from the new-account sheet (legacy `AccountCreator` via `runLegacy`: account + initial balance
 * transaction).
 */
import * as Effect from 'effect/Effect';
import { runLegacy } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { appRuntime } from '@ivy/di/AppRuntime';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';
import { getBaseCurrency } from '@ivy/features/settings/data/settings';

/**
 * Kotlin `start()`: puts the "data backup completed" flag in the app context, then syncs the exchange rates for the
 * base currency (a failing sync keeps the stored rates).
 */
export async function startMain(): Promise<void> {
  const baseCurrency = await getBaseCurrency();
  appRuntime().runSync(IvyWalletCtx.Tag).dataBackupCompleted = prefs.getBoolean(PrefKey.dataBackupCompleted, false);
  await syncExchangeRates(baseCurrency).catch(() => undefined);
}

/** Kotlin `createAccount(data)`. */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((it) => it.createAccount(data, () => Effect.void)));
}
