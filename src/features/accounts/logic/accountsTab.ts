/**
 * The Accounts tab (Kotlin `AccountsViewModel.startInternally` + `reorder`): every account with its balance, its
 * balance in the base currency and this month's income / expenses (`AccountDataAct`), and the wallet totals with and
 * without the accounts excluded from the balance (`CalcWalletBalanceAct`). The stats are the shared legacy domain
 * logic, called through `runLegacy` until the domain pass ports them.
 */
import { runLegacy } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { toDomainAccount } from '@ivy/data/repository/tableModels';
import { toImmutableList } from '@ivy/kotlin/collections';
import { toCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { currentMonthPeriod, toRange } from '@ivy/core/time/period';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { findAllAccounts, saveAccounts, type ValidAccount } from './accounts';

/** One account of the tab (Kotlin `AccountData`). */
export interface AccountTabItem {
  readonly account: ValidAccount;
  readonly balance: number;
  /** the balance in the base currency (accounts in another currency only) */
  readonly balanceBaseCurrency: number | null;
  readonly monthlyExpenses: number;
  readonly monthlyIncome: number;
}

export interface AccountsTabData {
  readonly baseCurrency: string;
  readonly accountsData: readonly AccountTabItem[];
  /** wallet balance including the excluded accounts */
  readonly totalBalanceWithExcluded: number;
  /** wallet balance of the accounts included in the balance */
  readonly totalBalanceWithoutExcluded: number;
}

/** The current month for `startDayOfMonth` ("this must be monthly"). */
function currentMonthRange(startDayOfMonth: number) {
  return toCloseTimeRange(toRange(currentMonthPeriod(startDayOfMonth), startDayOfMonth));
}

export async function loadAccountsTab(startDayOfMonth: number): Promise<AccountsTabData> {
  const range = currentMonthRange(startDayOfMonth);
  // BaseCurrencyAct
  const baseCurrency = (await findSettings()).currency;
  const accounts = await findAllAccounts();
  const includeTransfersInCalc = prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false);

  // AccountDataAct keeps the order of its input accounts
  const stats = await runLegacy(
    AccountDataAct.Tag.use((act) =>
      act.invoke(
        AccountDataAct.Input({
          accounts: toImmutableList(accounts.map(toDomainAccount)),
          range,
          baseCurrency,
          includeTransfersInCalc,
        }),
      ),
    ),
  );
  const accountsData = accounts.map((account, index): AccountTabItem => {
    const { balance, balanceBaseCurrency, monthlyExpenses, monthlyIncome } = stats[index]!;
    return { account, balance, balanceBaseCurrency, monthlyExpenses, monthlyIncome };
  });
  const totalWithExcluded = await runLegacy(
    CalcWalletBalanceAct.Tag.use((act) => act.invoke(CalcWalletBalanceAct.Input({ baseCurrency, withExcluded: true }))),
  );
  const totalWithoutExcluded = await runLegacy(
    CalcWalletBalanceAct.Tag.use((act) => act.invoke(CalcWalletBalanceAct.Input({ baseCurrency }))),
  );

  return {
    baseCurrency,
    accountsData,
    totalBalanceWithExcluded: totalWithExcluded.toDouble(),
    totalBalanceWithoutExcluded: totalWithoutExcluded.toDouble(),
  };
}

/**
 * Kotlin `reorder(newOrder)`: each account gets its list position as `orderNum` (`AccountRepository.save`: currency =
 * the account's resolved currency, `isSynced` = true).
 */
export async function reorderAccounts(newOrder: readonly AccountTabItem[]): Promise<void> {
  await saveAccounts(newOrder.map(({ account }, index) => ({ ...account, orderNum: index })));
}
