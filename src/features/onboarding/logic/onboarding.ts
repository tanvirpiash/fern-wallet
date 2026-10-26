/**
 * Onboarding work (Kotlin `OnboardingViewModel` + `OnboardingRouter`, non-UI parts): the settings row, account /
 * category creation, suggestions and preloading (`preloadData`), balances and logout.
 */
import * as Crypto from 'expo-crypto';
import { currencyCode, defaultCurrency } from '@fern/core/money/currency';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { findAll as findAllAccounts, type Account } from '@fern/features/accounts/data/accounts';
import {
  createAccount as createNewAccount,
  editAccount as editAccountWithBalance,
  type CreateAccountData,
} from '@fern/features/accounts/logic/accountCreator';
import { calculateAccountBalance } from '@fern/features/accounts/logic/walletAccount';
import { findAllCategories, type Category } from '@fern/features/categories/logic/categories';
import {
  createCategory as createNewCategory,
  editCategory as saveEditedCategory,
  type CreateCategoryData,
} from '@fern/features/categories/logic/categoryCreator';
import { syncExchangeRates } from '@fern/features/exchange-rates/logic/syncExchangeRates';
import {
  requestNotificationPermission,
  scheduleTransactionReminders,
} from '@fern/features/reminder/transactionReminder';
import { findAll as findAllSettings, findFirst, save, Theme } from '@fern/features/settings/data/settings';
import { logout as deleteAllData } from '@fern/features/settings/logic/logout';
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

/** An account with its balance (account currency), as the onboarding accounts step lists it. */
export interface AccountBalance {
  readonly account: Account;
  readonly balance: number;
}

/** Every account with its balance (account currency). */
export async function loadAccountsWithBalance(): Promise<readonly AccountBalance[]> {
  const accounts = await findAllAccounts();
  const result: AccountBalance[] = [];
  for (const account of accounts) {
    result.push({ account, balance: await calculateAccountBalance(account) });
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
export function accountSuggestions(baseCurrency: string): Promise<readonly CreateAccountData[]> {
  return Promise.resolve(preloadData.accountSuggestions(baseCurrency));
}

export function categorySuggestions(): Promise<readonly CreateCategoryData[]> {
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
 * Marks onboarding as completed — the root layout's guard then shows the app — asks for the notification permission
 * (when notifications are on), schedules the transaction reminder and syncs the exchange rates for the base currency
 * (a failed sync is ignored).
 */
export async function completeOnboarding(baseCurrency: string | null): Promise<void> {
  prefs.setBoolean(PrefKey.onboardingCompleted, true);

  if (prefs.getBoolean(PrefKey.showNotifications, true)) {
    requestNotificationPermission().catch((e: unknown) => console.warn('[reminder] permission request failed', e));
  }
  scheduleTransactionReminders().catch((e: unknown) => console.warn('[reminder] scheduling failed', e));
  const code = currencyCode(baseCurrency ?? defaultCurrency().code);
  if (code != null) await syncExchangeRates(code).catch(() => undefined);
}
