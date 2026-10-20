/**
 * Onboarding work (Kotlin `OnboardingViewModel` + `OnboardingRouter`, non-UI parts): the settings row, account /
 * category creation, suggestions and preloading (`preloadData`), balances and logout. The account list still comes
 * from the legacy `AccountsAct` (`runLegacy`, domain pass D2b).
 */
import * as Crypto from 'expo-crypto';
import { runLegacy } from '@ivy/core/legacy';
import { currencyCode } from '@ivy/core/money/currency';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { findAll as findAllAccounts, type Account } from '@ivy/features/accounts/data/accounts';
import {
  createAccount as createNewAccount,
  editAccount as editAccountWithBalance,
  type CreateAccountData,
} from '@ivy/features/accounts/logic/accountCreator';
import { calculateAccountBalance } from '@ivy/features/accounts/logic/walletAccount';
import { findAllCategories, type Category } from '@ivy/features/categories/logic/categories';
import {
  createCategory as createNewCategory,
  editCategory as saveEditedCategory,
  type CreateCategoryData,
} from '@ivy/features/categories/logic/categoryCreator';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';
import { scheduleTransactionReminders } from '@ivy/features/reminder/transactionReminder';
import { findAll as findAllSettings, findFirst, save, Theme } from '@ivy/features/settings/data/settings';
import { logout as deleteAllData } from '@ivy/features/settings/logic/logout';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import * as preloadData from './preloadData';

export type { CreateAccountData, CreateCategoryData };

/** The default buffer amount of a new settings row. */
const DEFAULT_BUFFER = 1000.0;

/**
 * Creates the settings row on the first start: theme from the system (dark / light), the default currency, no
 * name, buffer 1000. An existing row is kept.
 */
export async function initSettings(isSystemDarkMode: boolean, defaultCurrency: string): Promise<void> {
  if ((await findAllSettings()).length > 0) return;
  await save({
    theme: isSystemDarkMode ? Theme.DARK : Theme.LIGHT,
    currency: defaultCurrency,
    bufferAmount: DEFAULT_BUFFER,
    name: '',
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  });
}

/** "Logged in" = there are accounts already (e.g. imported from a backup). */
export async function hasAccounts(): Promise<boolean> {
  return (await findAllAccounts()).length > 0;
}

export async function updateBaseCurrency(code: string): Promise<void> {
  await save({ ...(await findFirst()), currency: code });
}

/** Every account with its balance (account currency). */
export async function loadAccountsWithBalance(): Promise<ImmutableList<AccountBalance>> {
  // TODO(D2b): switch to the plain accounts function
  const accounts = await runLegacy(AccountsAct.Tag.use((act) => act.invoke(undefined)));
  const result: AccountBalance[] = [];
  for (const account of accounts) {
    result.push(AccountBalance({ account, balance: await calculateAccountBalance(account) }));
  }
  return result;
}

export async function loadCategories(): Promise<readonly Category[]> {
  return findAllCategories();
}

/** Creates the account (with its initial balance; ignored when the name is blank). */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await createNewAccount(data);
}

/** Saves the account and adjusts its balance to `newBalance`. */
export async function editAccount(account: Account, newBalance: number): Promise<void> {
  await editAccountWithBalance(account, newBalance);
}

export async function createCategory(data: CreateCategoryData): Promise<void> {
  await createNewCategory(data);
}

export async function editCategory(updatedCategory: Category): Promise<void> {
  await saveEditedCategory(updatedCategory);
}

/** Cash, bank and Revolut in `baseCurrency`. */
export function accountSuggestions(baseCurrency: string): Promise<ImmutableList<CreateAccountData>> {
  return Promise.resolve(preloadData.accountSuggestions(baseCurrency));
}

export function categorySuggestions(): Promise<ImmutableList<CreateCategoryData>> {
  return Promise.resolve(preloadData.categorySuggestions());
}

/** "Skip" on the accounts step: creates Cash and Bank. */
export async function preloadAccounts(): Promise<void> {
  await preloadData.preloadAccounts();
}

/** "Skip" on the categories step: creates the default categories. */
export async function preloadCategories(): Promise<void> {
  await preloadData.preloadCategories();
}

/** Deletes every table's rows and all settings (back from the currency step of a "logged in" user). */
export async function logout(): Promise<void> {
  await deleteAllData();
}

/**
 * Marks onboarding as completed — the root layout's guard then shows the app — schedules the transaction reminder
 * and syncs the exchange rates for the base currency (a failed sync is ignored).
 */
export async function completeOnboarding(baseCurrency: string | null): Promise<void> {
  prefs.setBoolean(PrefKey.onboardingCompleted, true);

  scheduleTransactionReminders().catch((e: unknown) => console.warn('[reminder] scheduling failed', e));
  const code = currencyCode(baseCurrency ?? IvyCurrency.getDefault().code);
  if (code != null) await syncExchangeRates(code).catch(() => undefined);
}
