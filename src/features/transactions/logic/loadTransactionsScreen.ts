/**
 * What the account / category detail screen shows for a period (Kotlin `TransactionsViewModel.start` and its
 * `initFor*` branches): header numbers, the period's history with date dividers, upcoming and overdue planned
 * payments. Account numbers: `accounts/logic/balance`; history: `./history`; the account's planned payments:
 * `walletAccount`; the category / unspecified branches: `categoryLogic`.
 */
import * as Crypto from 'expo-crypto';
import { t } from '@fern/core/i18n';
import { Money } from '@fern/core/money/decimal';
import { exchange, missingCurrencies, recordMissingRate, type MissingRates } from '@fern/core/money/exchange';
import { prefs, PrefKey } from '@fern/core/storage/prefs';
import { accountOverdue, accountUpcoming } from '@fern/features/accounts/logic/walletAccount';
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
} from '@fern/features/categories/logic/categoryLogic';
import { convertAmount } from '@fern/features/exchange-rates/logic/exchangeRates';
import { type Transaction as TableTransaction, TransactionType } from '../data/transactions';
import { ARGB_RED_LIGHT } from '@fern/core/colors';
import { toRange, type TimePeriod, toClosedRange, type FromToTimeRange } from '@fern/core/time/period';
import { isNotNullOrBlank } from '@fern/core/text';
import {
  findAll as findAllAccounts,
  findById as findAccountById,
  type Account,
} from '@fern/features/accounts/data/accounts';
import { findAccount } from '@fern/features/accounts/logic/accounts';
import { accountBalance, accountIncomeExpense, accountTransactions } from '@fern/features/accounts/logic/balance';
import { findAllCategories, findCategory, type Category } from '@fern/features/categories/logic/categories';
import { findFirst as findSettings } from '@fern/features/settings/data/settings';
import { itemsWithDateDividers } from './history';
import { transactionItem, type HistoryItem, type TransactionItem } from './transactionItem';
import { baseCurrencyExchanger, itemsIncomeExpense } from './incomeExpense';

/** The screen's arguments (`TransactionsScreen` route params). */
export interface TransactionsTarget {
  readonly accountId: string | null;
  readonly categoryId: string | null;
  readonly unspecifiedCategory: boolean | null;
  readonly accountIdFilterList: readonly string[];
  /** a fixed transaction list (opened from Reports) */
  readonly transactions: readonly TransactionItem[];
}

/** A section of planned payments: the list and its totals. */
export interface DueTotals {
  readonly trns: readonly TransactionItem[];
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
  readonly history: readonly HistoryItem[];
  readonly upcoming: DueTotals;
  readonly overdue: DueTotals;
  /** currencies left out of the base-currency numbers (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

interface Common {
  readonly baseCurrency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly Account[];
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly range: FromToTimeRange;
  /** collects the currencies left out of the totals */
  readonly missing: MissingRates;
}

type Detail = Omit<TransactionsData, keyof Omit<Common, 'range' | 'missing'> | 'currency' | 'missingCurrencies'> & {
  readonly currency?: string;
};

const NO_DUE: DueTotals = { trns: [], income: 0, expenses: 0 };

/** Which `initFor*` branch the Kotlin `start(screen)` takes. */
export type TransactionsMode =
  | { readonly kind: 'account'; readonly accountId: string }
  | { readonly kind: 'category'; readonly categoryId: string }
  | { readonly kind: 'categoryWithTransactions'; readonly categoryId: string }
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
    missing: new Set(),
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
    missingCurrencies: missingCurrencies(common.missing),
  };
}

/** Kotlin `initForAccount`. */
async function forAccount(common: Common, accountId: string): Promise<Detail> {
  const { baseCurrency, range, missing } = common;
  const initialAccount = await findAccountById(accountId);
  if (initialAccount == null) throw new Error('account not found');
  const currency = isNotNullOrBlank(initialAccount.currency) ? initialAccount.currency : baseCurrency;

  const validAccount = await findAccount(accountId);
  if (validAccount == null) throw new Error('account not found');

  const balance = (await accountBalance(validAccount.id)).toNumber();
  let balanceBaseCurrency: number | null = null;
  if (baseCurrency !== currency) {
    // Kotlin converts the Double balance back (`toBigDecimal()`)
    const data = { baseCurrency, fromCurrency: currency };
    const exchanged = await exchange(data, Money.of(balance));
    if (exchanged == null) await recordMissingRate(missing, data, balance);
    balanceBaseCurrency = exchanged?.toNumber() ?? null;
  }

  const incomeExpense = await accountIncomeExpense(
    validAccount.id,
    toClosedRange(range),
    common.treatTransfersAsIncomeExpense,
  );

  // Kotlin quirk: `AccTrnsAct` reads the transactions without their tags, so the history shows none
  const trns = await accountTransactions(initialAccount.id, toClosedRange(range));
  const history = await itemsWithDateDividers(
    trns.map((it) => transactionItem(it)),
    baseCurrency,
    baseCurrencyExchanger(baseCurrency, missing),
  );

  return {
    account: initialAccount,
    category: null,
    currency,
    balance,
    balanceBaseCurrency,
    income: incomeExpense.income.toNumber(),
    expenses: incomeExpense.expense.toNumber(),
    initWithTransactions: false,
    history,
    upcoming: dueItems(await accountUpcoming(initialAccount.id, range)),
    overdue: dueItems(await accountOverdue(initialAccount.id, range)),
  };
}

/** A planned section with its transactions as the items the screen shows. */
function dueItems(due: { trns: readonly TableTransaction[]; income: number; expenses: number }): DueTotals {
  return { trns: due.trns.map((it) => transactionItem(it)), income: due.income, expenses: due.expenses };
}

/**
 * Kotlin `LegacyTrnDateDividers.withDateDividers(exchangeRatesLogic, …)`: the transactions grouped by day, each day
 * after a divider with its income / expenses in the base currency, converted with the deprecated `convertAmount`
 * (account currency, else the base currency; a missing account converts from ""); an amount without a rate is left
 * out (its currency goes into `missing`).
 */
async function withDateDividers(
  transactions: readonly TransactionItem[],
  missing: MissingRates,
): Promise<HistoryItem[]> {
  const baseCurrency = (await findSettings()).currency;
  return itemsWithDateDividers(transactions, baseCurrency, async (accountId, amount) => {
    const account = await findAccountById(accountId);
    const fromCurrency = account != null ? (account.currency ?? baseCurrency) : '';
    const converted = await convertAmount(baseCurrency, amount.toNumber(), fromCurrency, baseCurrency, missing);
    return converted != null ? Money.of(converted) : Money.ZERO;
  });
}

/**
 * Kotlin `initForCategory` (`transactions == null`) and `initForCategoryWithTransactions` (a fixed list from
 * Reports: stats and history from that list, transfers left out).
 */
async function forCategory(
  common: Common,
  categoryId: string,
  accountFilterList: readonly string[],
  transactions: readonly TransactionItem[] | null,
): Promise<Detail> {
  const { range, missing } = common;
  const accountFilterSet: ReadonlySet<string> = new Set(accountFilterList);
  const validCategory = await findCategory(categoryId);
  if (validCategory == null) throw new Error('category not found');

  let balance: number;
  let income: number;
  let expenses: number;
  let history: HistoryItem[];
  if (transactions == null) {
    const categoryHistory = await historyByCategory(categoryId, range, accountFilterSet);
    balance = await categoryBalance(categoryHistory, missing);
    income = await calculateCategoryIncome(categoryId, range, accountFilterSet, missing);
    expenses = await calculateCategoryExpenses(categoryId, range, accountFilterSet, missing);
    history = await withDateDividers(
      categoryHistory.map((it) => transactionItem(it)),
      missing,
    );
  } else {
    const trans = transactions.filter((it) => it.type !== TransactionType.TRANSFER && it.categoryId === categoryId);
    const incomeTrans = transactions.filter((it) => it.categoryId === categoryId && it.type === TransactionType.INCOME);
    const expenseTrans = transactions.filter(
      (it) => it.categoryId === categoryId && it.type === TransactionType.EXPENSE,
    );
    // Kotlin quirk: when nothing of the list is left for the category, the stats and history come from the database
    const categoryHistory: readonly TransactionItem[] =
      trans.length > 0
        ? ofAccounts(trans, accountFilterSet)
        : (await historyByCategory(categoryId, range, accountFilterSet)).map((it) => transactionItem(it));
    balance = await categoryBalance(categoryHistory, missing);
    income = await sumOfAccounts(incomeTrans, accountFilterSet, missing);
    expenses = await sumOfAccounts(expenseTrans, accountFilterSet, missing);
    history = await withDateDividers(categoryHistory, missing);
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
    upcoming: dueItems(await upcomingByCategory(categoryId, range, missing)),
    overdue: dueItems(await overdueByCategory(categoryId, range, missing)),
  };
}

/** Kotlin `initForUnspecifiedCategory`. */
async function forUnspecified(common: Common): Promise<Detail> {
  const { range, missing } = common;
  return {
    account: null,
    category: null,
    balance: await calculateUnspecifiedBalance(range, missing),
    balanceBaseCurrency: null,
    income: await calculateUnspecifiedIncome(range, missing),
    expenses: await calculateUnspecifiedExpenses(range, missing),
    initWithTransactions: false,
    history: await withDateDividers(
      (await historyUnspecified(range)).map((it) => transactionItem(it)),
      missing,
    ),
    upcoming: dueItems(await upcomingUnspecified(range, missing)),
    overdue: dueItems(await overdueUnspecified(range, missing)),
  };
}

/** The temporary "Account Transfers" category Reports opens (a new random id every time, like Kotlin). */
export function accountTransfersCategory(): Category {
  return {
    name: t('account_transfers'),
    color: ARGB_RED_LIGHT,
    icon: 'transfer',
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
}

/** The transfers without a category from or to one of the filtered accounts. */
export function accountTransfers(
  transactions: readonly TransactionItem[],
  accountFilterList: readonly string[],
): TransactionItem[] {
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
  accountFilterList: readonly string[],
  transactions: readonly TransactionItem[],
): Promise<Detail> {
  const { baseCurrency, missing } = common;
  const trans = accountTransfers(transactions, accountFilterList);
  const accounts = accountFilterList.flatMap((accId) => common.accounts.find((it) => it.id === accId) ?? []);
  const historyIncomeExpense = await itemsIncomeExpense(trans, accounts, baseCurrency, missing);
  const income = historyIncomeExpense.transferIncome.toNumber();
  const expenses = historyIncomeExpense.transferExpense.toNumber();
  return {
    account: null,
    category: accountTransfersCategory(),
    balance: income - expenses,
    balanceBaseCurrency: null,
    income,
    expenses,
    initWithTransactions: true,
    history: await itemsWithDateDividers(transactions, baseCurrency, baseCurrencyExchanger(baseCurrency, missing)),
    upcoming: NO_DUE,
    overdue: NO_DUE,
  };
}
