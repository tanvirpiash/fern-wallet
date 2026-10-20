/**
 * The Accounts tab (Kotlin `AccountsViewModel.startInternally` + `reorder`): every account with its balance, its
 * balance in the base currency and this month's income / expenses (`AccountDataAct`), and the wallet totals with and
 * without the accounts excluded from the balance (`CalcWalletBalanceAct`). The stats are the shared legacy domain
 * logic, called through `runLegacy` until the domain pass ports them.
 */
import * as Effect from 'effect/Effect';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { toImmutableList } from '@ivy/kotlin/collections';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';
import { toCloseTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { CalcWalletBalanceAct } from '@ivy/wallet/domain/action/wallet/CalcWalletBalanceAct';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { saveMany } from '../data/accounts';

export interface AccountsTabData {
  readonly baseCurrency: string;
  readonly accountsData: readonly AccountData[];
  /** wallet balance including the excluded accounts */
  readonly totalBalanceWithExcluded: number;
  /** wallet balance of the accounts included in the balance */
  readonly totalBalanceWithoutExcluded: number;
}

/** The current month for `startDayOfMonth` ("this must be monthly"). */
function currentMonthRange(startDayOfMonth: number) {
  return runLegacy(
    Effect.gen(function* () {
      const converter = yield* TimeConverter.Tag;
      const provider = yield* TimeProvider.Tag;
      return toCloseTimeRange(toRange(TimePeriod.currentMonth(startDayOfMonth), startDayOfMonth, converter, provider));
    }),
  );
}

export async function loadAccountsTab(startDayOfMonth: number): Promise<AccountsTabData> {
  const range = await currentMonthRange(startDayOfMonth);
  // BaseCurrencyAct
  const baseCurrency = (await findSettings()).currency;
  const accounts = toImmutableList(await runLegacy(AccountRepository.Tag.use((it) => it.findAll())));
  const includeTransfersInCalc = prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false);

  const accountsData = await runLegacy(
    AccountDataAct.Tag.use((act) =>
      act.invoke(AccountDataAct.Input({ accounts, range, baseCurrency, includeTransfersInCalc })),
    ),
  );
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
 * Kotlin `reorder(newOrder)`: each account gets its list position as `orderNum` (`AccountRepository.save`, i.e.
 * the domain account mapped back to its row: currency = the asset code, `isSynced` = true).
 */
export async function reorderAccounts(newOrder: readonly AccountData[]): Promise<void> {
  await saveMany(
    newOrder.map(({ account }, index) => ({
      name: account.name.value,
      currency: account.asset.code,
      color: account.color.value,
      icon: account.icon?.id ?? null,
      orderNum: index,
      includeInBalance: account.includeInBalance,
      isSynced: true,
      isDeleted: false,
      id: account.id.value,
    })),
  );
}
