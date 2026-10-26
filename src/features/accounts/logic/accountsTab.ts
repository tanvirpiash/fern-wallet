/**
 * The Accounts tab (Kotlin `AccountsViewModel.startInternally` + `reorder`): every account with its balance, its
 * balance in the base currency and this month's income / expenses (`accountsData`), and the wallet totals with and
 * without the accounts excluded from the balance (`walletBalance`).
 */
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { currentMonthPeriod, toRange, toClosedRange } from '@fern/core/time/period';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import { findAllAccounts, saveAccounts } from './accounts';
import { accountBalances, accountsData, walletBalance, type AccountBalances, type AccountData } from './balance';

/** One account of the tab (Kotlin `AccountData`). */
export type AccountTabItem = AccountData;

export interface AccountsTabData {
  readonly baseCurrency: string;
  readonly accountsData: readonly AccountTabItem[];
  /** wallet balance including the excluded accounts */
  readonly totalBalanceWithExcluded: number;
  /** wallet balance of the accounts included in the balance */
  readonly totalBalanceWithoutExcluded: number;
  /** currencies left out of the totals / base-currency balances (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

/** The current month for `startDayOfMonth` ("this must be monthly"). */
function currentMonthRange(startDayOfMonth: number) {
  return toClosedRange(toRange(currentMonthPeriod(startDayOfMonth), startDayOfMonth));
}

export async function loadAccountsTab(
  startDayOfMonth: number,
  allBalances?: AccountBalances,
): Promise<AccountsTabData> {
  const balances = allBalances ?? (await accountBalances());
  const range = currentMonthRange(startDayOfMonth);
  // BaseCurrencyAct
  const baseCurrency = (await findSettings()).currency;
  const accounts = await findAllAccounts();
  const includeTransfersInCalc = prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false);

  const missing: MissingRates = new Set();
  const totalWithExcluded = await walletBalance({ baseCurrency, withExcluded: true, missing, balances });
  const totalWithoutExcluded = await walletBalance({ baseCurrency, balances });

  return {
    baseCurrency,
    accountsData: await accountsData(accounts, baseCurrency, range, includeTransfersInCalc, missing, balances),
    totalBalanceWithExcluded: totalWithExcluded.toNumber(),
    totalBalanceWithoutExcluded: totalWithoutExcluded.toNumber(),
    missingCurrencies: missingCurrencies(missing),
  };
}

/**
 * Kotlin `reorder(newOrder)`: each account gets its list position as `orderNum` (`AccountRepository.save`: currency =
 * the account's resolved currency, `isSynced` = true).
 */
export async function reorderAccounts(newOrder: readonly AccountTabItem[]): Promise<void> {
  await saveAccounts(newOrder.map(({ account }, index) => ({ ...account, orderNum: index })));
}
