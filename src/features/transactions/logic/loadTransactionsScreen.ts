/**
 * What the account / category detail screen shows for a period (Kotlin `TransactionsViewModel.start` and its
 * `initFor*` branches): header numbers, the period's history with date dividers, upcoming and overdue planned
 * payments. The account / category stats and planned sections are plain functions (`walletAccount`,
 * `categoryLogic`); the account Acts and the history grouping are still the legacy domain logic, called through
 * `runLegacy` until the domain pass (D2b) ports them.
 */
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { runLegacy } from '@ivy/core/legacy';
import { t } from '@ivy/core/i18n';
import { prefs, PrefKey } from '@ivy/core/storage/prefs';
import {
  fromDomainTransaction,
  toDomainAccount,
  toLegacyTag,
  toLegacyTransaction,
} from '@ivy/data/repository/tableModels';
import { accountOverdue, accountUpcoming } from '@ivy/features/accounts/logic/walletAccount';
import {
  calculateCategoryExpenses,
  calculateCategoryIncome,
  calculateUnspecifiedBalance,
  calculateUnspecifiedExpenses,
  calculateUnspecifiedIncome,
  categoryBalance,
  historyByCategory,
  historyUnspecified,
  ofAccounts,
  overdueByCategory,
  overdueUnspecified,
  sumOfAccounts,
  upcomingByCategory,
  upcomingUnspecified,
  type TypedAmount,
} from '@ivy/features/categories/logic/categoryLogic';
import { convertAmount } from '@ivy/features/exchange-rates/logic/exchangeRates';
import { LegacyTrnDateDividers } from '@ivy/legacy/domain/pure/transaction/TrnDateDividers';
import type { Transaction as TableTransaction } from '../data/transactions';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { toBigDecimal } from '@ivy/java/math';
import { UUID } from '@ivy/kotlin/UUID';
import { toCloseTimeRange, type FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { toRange, type TimePeriod } from '@ivy/core/time/period';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { LegacyTrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { toImmutableList } from '@ivy/kotlin/collections';
import {
  findAll as findAllAccounts,
  findById as findAccountById,
  type Account,
} from '@ivy/features/accounts/data/accounts';
import { findAccount } from '@ivy/features/accounts/logic/accounts';
import { findAllCategories, findCategory, type Category } from '@ivy/features/categories/logic/categories';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { findTagsByIds } from '@ivy/features/tags/logic/tags';

/** The screen's arguments (`TransactionsScreen` route params). */
export interface TransactionsTarget {
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly unspecifiedCategory: boolean | null;
  readonly accountIdFilterList: readonly UUID[];
  /** a fixed transaction list (opened from Reports) */
  readonly transactions: readonly Transaction[];
}

/** A section of planned payments: the list and its totals. */
export interface DueTotals {
  readonly trns: readonly Transaction[];
  readonly income: number;
  readonly expenses: number;
}

export interface TransactionsData {
  readonly baseCurrency: string;
  /** the account's currency (base currency for everything else) */
  readonly currency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly Account[];
  readonly account: Account | null;
  readonly category: Category | null;
  readonly balance: number;
  /** the account balance in the base currency (accounts in another currency only) */
  readonly balanceBaseCurrency: number | null;
  readonly income: number;
  readonly expenses: number;
  /** opened with a fixed transaction list: the period can't change */
  readonly initWithTransactions: boolean;
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly history: readonly TransactionHistoryItem[];
  readonly upcoming: DueTotals;
  readonly overdue: DueTotals;
}

interface Common {
  readonly baseCurrency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly Account[];
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly range: FromToTimeRange;
}

type Detail = Omit<TransactionsData, keyof Omit<Common, 'range'> | 'currency'> & { readonly currency?: string };

const NO_DUE: DueTotals = { trns: [], income: 0, expenses: 0 };

/** Which `initFor*` branch the Kotlin `start(screen)` takes. */
export type TransactionsMode =
  | { readonly kind: 'account'; readonly accountId: UUID }
  | { readonly kind: 'category'; readonly categoryId: UUID }
  | { readonly kind: 'categoryWithTransactions'; readonly categoryId: UUID }
  | { readonly kind: 'accountTransfers' }
  | { readonly kind: 'unspecified' };

export function transactionsMode(target: TransactionsTarget): TransactionsMode {
  const { accountId, categoryId, transactions, unspecifiedCategory } = target;
  if (accountId != null) return { kind: 'account', accountId };
  if (categoryId != null && transactions.length === 0) return { kind: 'category', categoryId };
  // unspecifiedCategory == false is explicitly checked to accommodate for a temp AccountTransfers Category during
  // Reports Screen
  if (categoryId != null && transactions.length > 0 && unspecifiedCategory === false) {
    return { kind: 'categoryWithTransactions', categoryId };
  }
  if (unspecifiedCategory === true && transactions.length > 0) return { kind: 'accountTransfers' };
  if (unspecifiedCategory === true) return { kind: 'unspecified' };
  throw new Error('no id provided');
}

export async function loadTransactionsScreen(
  target: TransactionsTarget,
  period: TimePeriod,
  startDayOfMonth: number,
): Promise<TransactionsData> {
  const mode = transactionsMode(target);
  const baseCurrency = (await findSettings()).currency;
  const common: Common = {
    baseCurrency,
    categories: await findAllCategories(),
    accounts: await findAllAccounts(),
    treatTransfersAsIncomeExpense: prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false),
    range: toRange(period, startDayOfMonth),
  };

  let detail: Detail;
  switch (mode.kind) {
    case 'account':
      detail = await forAccount(common, mode.accountId);
      break;
    case 'category':
      detail = await forCategory(common, mode.categoryId, target.accountIdFilterList, null);
      break;
    case 'categoryWithTransactions':
      detail = await forCategory(common, mode.categoryId, target.accountIdFilterList, target.transactions);
      break;
    case 'accountTransfers':
      detail = await forAccountTransfers(common, target.accountIdFilterList, target.transactions);
      break;
    case 'unspecified':
      detail = await forUnspecified(common);
      break;
  }
  return {
    baseCurrency,
    categories: common.categories,
    accounts: common.accounts,
    treatTransfersAsIncomeExpense: common.treatTransfersAsIncomeExpense,
    ...detail,
    currency: detail.currency ?? baseCurrency,
  };
}

/** Kotlin `initForAccount`. */
async function forAccount(common: Common, accountId: UUID): Promise<Detail> {
  const { baseCurrency, range } = common;
  const initialAccount = await findAccountById(accountId);
  if (initialAccount == null) throw new Error('account not found');
  const currency = isNotNullOrBlank(initialAccount.currency) ? initialAccount.currency : baseCurrency;

  const validAccount = await findAccount(accountId);
  if (validAccount == null) throw new Error('account not found');
  const account = toDomainAccount(validAccount);

  const balance = (
    await runLegacy(CalcAccBalanceAct.Tag.use((act) => act.invoke(CalcAccBalanceAct.Input({ account }))))
  ).balance.toDouble();
  let balanceBaseCurrency: number | null = null;
  if (baseCurrency !== currency) {
    const exchanged = await runLegacy(
      ExchangeAct.Tag.use((act) =>
        act.invoke(
          ExchangeAct.Input({
            data: ExchangeData({ baseCurrency, fromCurrency: Option.fromNullishOr(currency) }),
            amount: toBigDecimal(balance),
          }),
        ),
      ),
    );
    balanceBaseCurrency = Option.getOrNull(exchanged)?.toDouble() ?? null;
  }

  const { incomeExpensePair } = await runLegacy(
    CalcAccIncomeExpenseAct.Tag.use((act) =>
      act.invoke(
        CalcAccIncomeExpenseAct.Input({
          account,
          range: toCloseTimeRange(range),
          includeTransfersInCalc: common.treatTransfersAsIncomeExpense,
        }),
      ),
    ),
  );

  const trns = await runLegacy(
    AccTrnsAct.Tag.use((act) =>
      act.invoke(AccTrnsAct.Input({ accountId: initialAccount.id, range: toCloseTimeRange(range) })),
    ),
  );
  const transactions: Transaction[] = [];
  for (const trn of trns) {
    const tags = await findTagsByIds(trn.tags.map((it) => it.value));
    transactions.push(toLegacyTransaction(fromDomainTransaction(trn), toImmutableList(tags.map(toLegacyTag))));
  }
  const history = await runLegacy(
    LegacyTrnsWithDateDivsAct.Tag.use((act) =>
      act.invoke(LegacyTrnsWithDateDivsAct.Input({ baseCurrency, transactions })),
    ),
  );

  return {
    account: initialAccount,
    category: null,
    currency,
    balance,
    balanceBaseCurrency,
    income: incomeExpensePair.income.toDouble(),
    expenses: incomeExpensePair.expense.toDouble(),
    initWithTransactions: false,
    history,
    upcoming: legacyDue(await accountUpcoming(initialAccount.id, range)),
    overdue: legacyDue(await accountOverdue(initialAccount.id, range)),
  };
}

/** A planned section with its transactions as the legacy model the screen shows. */
function legacyDue(due: { trns: readonly TableTransaction[]; income: number; expenses: number }): DueTotals {
  return { trns: due.trns.map((it) => toLegacyTransaction(it)), income: due.income, expenses: due.expenses };
}

/** The amount (as a double) and type of a legacy transaction. */
const typedAmount = (it: Transaction): TypedAmount => ({
  accountId: it.accountId,
  type: it.type,
  amount: it.amount.toDouble(),
});

/**
 * Kotlin `LegacyTrnDateDividers.withDateDividers(exchangeRatesLogic, …)`: the transactions grouped by day, each day
 * after a divider with its income / expenses in the base currency (converted with the deprecated `convertAmount`).
 */
async function withDateDividers(transactions: readonly Transaction[]): Promise<TransactionHistoryItem[]> {
  const baseCurrency = (await findSettings()).currency;
  // TODO(D2b): switch to the plain date-divider function
  return runLegacy(
    LegacyTrnDateDividers.transactionsWithDateDividers(
      transactions,
      baseCurrency,
      (accountId) => Effect.promise(() => findAccountById(accountId)),
      (data, amount) =>
        Effect.promise(async () =>
          Option.fromNullishOr(
            toBigDecimal(
              await convertAmount(
                data.baseCurrency,
                amount.toDouble(),
                Option.getOrNull(data.fromCurrency) ?? '',
                data.toCurrency,
              ),
            ),
          ),
        ),
    ),
  );
}

/**
 * Kotlin `initForCategory` (`transactions == null`) and `initForCategoryWithTransactions` (a fixed list from
 * Reports: stats and history from that list, transfers left out).
 */
async function forCategory(
  common: Common,
  categoryId: UUID,
  accountFilterList: readonly UUID[],
  transactions: readonly Transaction[] | null,
): Promise<Detail> {
  const { range } = common;
  const accountFilterSet: ReadonlySet<UUID> = new Set(accountFilterList);
  const validCategory = await findCategory(categoryId);
  if (validCategory == null) throw new Error('category not found');

  let balance: number;
  let income: number;
  let expenses: number;
  let history: TransactionHistoryItem[];
  if (transactions == null) {
    const categoryHistory = await historyByCategory(categoryId, range, accountFilterSet);
    balance = await categoryBalance(categoryHistory);
    income = await calculateCategoryIncome(categoryId, range, accountFilterSet);
    expenses = await calculateCategoryExpenses(categoryId, range, accountFilterSet);
    history = await withDateDividers(categoryHistory.map((it) => toLegacyTransaction(it)));
  } else {
    const trans = transactions.filter((it) => it.type !== TransactionType.TRANSFER && it.categoryId === categoryId);
    const incomeTrans = transactions.filter((it) => it.categoryId === categoryId && it.type === TransactionType.INCOME);
    const expenseTrans = transactions.filter(
      (it) => it.categoryId === categoryId && it.type === TransactionType.EXPENSE,
    );
    // Kotlin quirk: when nothing of the list is left for the category, the stats and history come from the database
    const categoryHistory: readonly Transaction[] =
      trans.length > 0
        ? ofAccounts(trans, accountFilterSet)
        : (await historyByCategory(categoryId, range, accountFilterSet)).map((it) => toLegacyTransaction(it));
    balance = await categoryBalance(categoryHistory.map(typedAmount));
    income = await sumOfAccounts(incomeTrans.map(typedAmount), accountFilterSet);
    expenses = await sumOfAccounts(expenseTrans.map(typedAmount), accountFilterSet);
    history = await withDateDividers(categoryHistory);
  }

  return {
    account: null,
    category: validCategory,
    balance,
    balanceBaseCurrency: null,
    income,
    expenses,
    initWithTransactions: transactions != null,
    history,
    upcoming: legacyDue(await upcomingByCategory(categoryId, range)),
    overdue: legacyDue(await overdueByCategory(categoryId, range)),
  };
}

/** Kotlin `initForUnspecifiedCategory`. */
async function forUnspecified(common: Common): Promise<Detail> {
  const { range } = common;
  return {
    account: null,
    category: null,
    balance: await calculateUnspecifiedBalance(range),
    balanceBaseCurrency: null,
    income: await calculateUnspecifiedIncome(range),
    expenses: await calculateUnspecifiedExpenses(range),
    initWithTransactions: false,
    history: await withDateDividers((await historyUnspecified(range)).map((it) => toLegacyTransaction(it))),
    upcoming: legacyDue(await upcomingUnspecified(range)),
    overdue: legacyDue(await overdueUnspecified(range)),
  };
}

/** The temporary "Account Transfers" category Reports opens (a new random id every time, like Kotlin). */
export function accountTransfersCategory(): Category {
  return {
    name: t('account_transfers'),
    color: RedLight.toArgb(),
    icon: 'transfer',
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    id: UUID.randomUUID(),
  };
}

/** The transfers without a category from or to one of the filtered accounts. */
export function accountTransfers(
  transactions: readonly Transaction[],
  accountFilterList: readonly UUID[],
): Transaction[] {
  const accountFilterIdSet = new Set(accountFilterList);
  return transactions.filter(
    (it) =>
      it.categoryId == null &&
      (accountFilterIdSet.has(it.accountId) || (it.toAccountId != null && accountFilterIdSet.has(it.toAccountId))) &&
      it.type === TransactionType.TRANSFER,
  );
}

/**
 * Kotlin `initForAccountTransfersCategory`: income/expenses from the filtered accounts' transfers; the history shows
 * the whole list (Kotlin quirk, kept). No upcoming / overdue sections.
 */
async function forAccountTransfers(
  common: Common,
  accountFilterList: readonly UUID[],
  transactions: readonly Transaction[],
): Promise<Detail> {
  const { baseCurrency } = common;
  const trans = accountTransfers(transactions, accountFilterList);
  const accounts = accountFilterList.flatMap((accId) => common.accounts.find((it) => it.id === accId) ?? []);
  const historyIncomeExpense = await runLegacy(
    LegacyCalcTrnsIncomeExpenseAct.Tag.use((act) =>
      act.invoke(LegacyCalcTrnsIncomeExpenseAct.Input({ transactions: trans, accounts, baseCurrency })),
    ),
  );
  const income = historyIncomeExpense.transferIncome.toDouble();
  const expenses = historyIncomeExpense.transferExpense.toDouble();
  return {
    account: null,
    category: accountTransfersCategory(),
    balance: income - expenses,
    balanceBaseCurrency: null,
    income,
    expenses,
    initWithTransactions: true,
    history: await runLegacy(
      LegacyTrnsWithDateDivsAct.Tag.use((act) =>
        act.invoke(LegacyTrnsWithDateDivsAct.Input({ baseCurrency, transactions })),
      ),
    ),
    upcoming: NO_DUE,
    overdue: NO_DUE,
  };
}
