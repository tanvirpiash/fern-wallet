/**
 * Onboarding work (Kotlin `OnboardingViewModel` + `OnboardingRouter`, non-UI parts). The settings row is written
 * with the settings data module; account / category creation, suggestions and preloading, balances and logout still
 * run the legacy code (`runLegacy`) — shared domain logic the domain pass ports once.
 */
import * as Effect from 'effect/Effect';
import * as Crypto from 'expo-crypto';
import { runLegacy } from '@ivy/core/legacy';
import { currencyCode } from '@ivy/core/money/currency';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import type { Category } from '@ivy/data/model/Category';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { findAll as findAllAccounts } from '@ivy/features/accounts/data/accounts';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';
import { scheduleTransactionReminders } from '@ivy/features/reminder/transactionReminder';
import { findAll as findAllSettings, findFirst, save, Theme } from '@ivy/features/settings/data/settings';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { PreloadDataLogic } from '@ivy/wallet/domain/deprecated/logic/PreloadDataLogic';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';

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
  return runLegacy(
    Effect.gen(function* () {
      const accountsAct = yield* AccountsAct.Tag;
      const accountLogic = yield* WalletAccountLogic.Tag;
      const result: AccountBalance[] = [];
      for (const account of yield* accountsAct.invoke(undefined)) {
        result.push(AccountBalance({ account, balance: yield* accountLogic.calculateAccountBalance(account) }));
      }
      return result;
    }),
  );
}

export async function loadCategories(): Promise<readonly Category[]> {
  return runLegacy(CategoryRepository.Tag.use((it) => it.findAll()));
}

/** Creates the account (with its initial balance; ignored when the name is blank). */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((it) => it.createAccount(data, () => Effect.void)));
}

/** Saves the account and adjusts its balance to `newBalance`. */
export async function editAccount(account: Account, newBalance: number): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((it) => it.editAccount(account, newBalance, () => Effect.void)));
}

export async function createCategory(data: CreateCategoryData): Promise<void> {
  await runLegacy(CategoryCreator.Tag.use((it) => it.createCategory(data, () => Effect.void)));
}

export async function editCategory(updatedCategory: Category): Promise<void> {
  await runLegacy(CategoryCreator.Tag.use((it) => it.editCategory(updatedCategory, () => Effect.void)));
}

/** Cash, bank and Revolut in `baseCurrency`. */
export async function accountSuggestions(baseCurrency: string): Promise<ImmutableList<CreateAccountData>> {
  return runLegacy(PreloadDataLogic.Tag.use((it) => Effect.succeed(it.accountSuggestions(baseCurrency))));
}

export async function categorySuggestions(): Promise<ImmutableList<CreateCategoryData>> {
  return runLegacy(PreloadDataLogic.Tag.use((it) => Effect.succeed(it.categorySuggestions())));
}

/** "Skip" on the accounts step: creates Cash and Bank. */
export async function preloadAccounts(): Promise<void> {
  await runLegacy(PreloadDataLogic.Tag.use((it) => it.preloadAccounts()));
}

/** "Skip" on the categories step: creates the default categories. */
export async function preloadCategories(): Promise<void> {
  await runLegacy(PreloadDataLogic.Tag.use((it) => it.preloadCategories()));
}

/** Deletes every table's rows and all settings (back from the currency step of a "logged in" user). */
export async function logout(): Promise<void> {
  await runLegacy(LogoutLogic.Tag.use((it) => it.logout()));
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
