/**
 * Account and wallet numbers (Kotlin `AccTrnsAct`, `CalcAccBalanceAct`, `CalcAccIncomeExpenseAct`, `AccountDataAct`,
 * `CalcWalletBalanceAct`, `CalcIncomeExpenseAct` + `AccountValueFunctions`): balances and income / expenses summed
 * like Kotlin's `BigDecimal` (`Money`) over the transactions in repository form (`transactionRules`).
 *
 * All-time balances come from one narrow scan of every dated row (`accountBalances`): Kotlin rebuilt each account's
 * balance from its full rows, two to three times per screen. A transaction counts in its own account; a transfer also
 * in its destination. (Kotlin also counted an income / expense with a leftover `toAccountId` in that other account, and
 * twice when it was the same account: fixed, user 2026-10-26.)
 *
 * Kotlin quirks kept:
 * - an account's transactions in a range are the ones from it followed by the ones whose `toAccountId` is it;
 * - `walletBalance` throws when an account has a blank name or a blank currency (Kotlin `error(…)`); it converts the
 *   account's normalized currency with the base currency as given;
 * - `walletIncomeExpense` converts with the account's currency as stored.
 */
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { Money, MoneySum } from '@fern/core/money/decimal';
import { currencyCode, isPositiveNumber } from '@fern/core/money/currency';
import { exchange, exchangeOrZero, recordMissingRate, type MissingRates } from '@fern/core/money/exchange';
import { allTimeRange, type ClosedTimeRange } from '@fern/core/time/period';
import { notBlankTrimmed } from '@fern/core/values';
import type { IncomeExpensePair } from '@fern/features/transactions/logic/incomeExpense';
import {
  findAccountBalanceRowsBetween,
  findBalanceRowsBetween,
  findFirstDateAfter,
  type BalanceRow,
} from '@fern/features/transactions/data/transactions';
import {
  accountsAndAmountRejection,
  findByAccountAndBetween,
  findTransactionsBetween,
  findTransfersToAccountAndBetween,
  TransactionType,
  type Transaction,
} from '@fern/features/transactions/logic/transactionRules';
import { findAll, type Account } from '../data/accounts';
import { validAccountsById, type ValidAccount } from './accounts';

/** Every account's all-time balance (account currency) by account id; an account without transactions is absent. */
export type AccountBalances = ReadonlyMap<string, Money>;

/**
 * The balances `rows` give: each valid row adds its value to its account, a transfer also its destination value to
 * the destination account (rows the repository mapping rejects are left out, like everywhere).
 */
export function balancesOf(rows: readonly BalanceRow[], isValidAccount: (id: string) => boolean): Map<string, Money> {
  const sums = new Map<string, MoneySum>();
  const of = (accountId: string) => {
    let sum = sums.get(accountId);
    if (sum == null) sums.set(accountId, (sum = new MoneySum()));
    return sum;
  };
  for (const row of rows) {
    if (accountsAndAmountRejection(row, isValidAccount) != null) continue;
    switch (row.type) {
      case TransactionType.INCOME:
        of(row.accountId).add(row.amount);
        break;
      case TransactionType.EXPENSE:
        of(row.accountId).subtract(row.amount);
        break;
      case TransactionType.TRANSFER:
        of(row.accountId).subtract(row.amount);
        // repository form: an invalid destination amount is the amount
        of(row.toAccountId as string).add(
          row.toAmount != null && isPositiveNumber(row.toAmount) ? row.toAmount : row.amount,
        );
        break;
    }
  }
  return new Map([...sums].map(([accountId, sum]) => [accountId, sum.toMoney()]));
}

/** Every account's all-time balance (up to now): one scan of the dated rows. */
export async function accountBalances(db: Db = appDb): Promise<AccountBalances> {
  const range = allTimeRange();
  const [rows, accounts] = await Promise.all([findBalanceRowsBetween(range.from, range.to, db), validAccountsById(db)]);
  return balancesOf(rows, (id) => accounts.has(id));
}

/** `accountBalances` and until when they are current: the next dated row after now joins them then (null: none). */
export interface CurrentBalances {
  readonly balances: AccountBalances;
  readonly until: Instant | null;
}

export async function currentAccountBalances(db: Db = appDb): Promise<CurrentBalances> {
  const range = allTimeRange();
  const [rows, accounts, until] = await Promise.all([
    findBalanceRowsBetween(range.from, range.to, db),
    validAccountsById(db),
    findFirstDateAfter(range.to, db),
  ]);
  return { balances: balancesOf(rows, (id) => accounts.has(id)), until };
}

/** Kotlin `AccTrnsAct`: the account's transactions dated in `range`, then the transfers to it. */
export async function accountTransactions(
  accountId: string,
  range: ClosedTimeRange,
  db: Db = appDb,
): Promise<Transaction[]> {
  return [
    ...(await findByAccountAndBetween(accountId, range.from, range.to, db)),
    ...(await findTransfersToAccountAndBetween(accountId, range.from, range.to, db)),
  ];
}

/** Kotlin `CalcAccBalanceAct`: one account's all-time balance (account currency). */
export async function accountBalance(accountId: string, db: Db = appDb): Promise<Money> {
  const range = allTimeRange();
  const [rows, accounts] = await Promise.all([
    findAccountBalanceRowsBetween(accountId, range.from, range.to, db),
    validAccountsById(db),
  ]);
  return balancesOf(rows, (id) => accounts.has(id)).get(accountId) ?? Money.ZERO;
}

/**
 * Kotlin `CalcAccIncomeExpenseAct`: the account's income and expenses in `range` (all time by default); with
 * `includeTransfersInCalc`, transfers in count as income and transfers out as expenses.
 */
export async function accountIncomeExpense(
  accountId: string,
  range: ClosedTimeRange | null = null,
  includeTransfersInCalc = false,
): Promise<IncomeExpensePair> {
  return incomeExpenseOf(
    await accountTransactions(accountId, range ?? allTimeRange()),
    accountId,
    includeTransfersInCalc,
  );
}

/** `accountIncomeExpense` of transactions already read (`accountTransactions`, or any rows that include them). */
export function incomeExpenseOf(
  transactions: readonly Transaction[],
  accountId: string,
  includeTransfersInCalc = false,
): IncomeExpensePair {
  const income = new MoneySum();
  const expense = new MoneySum();
  for (const t of transactions) {
    const own = t.accountId === accountId;
    if (own && t.type === TransactionType.INCOME) income.add(t.amount);
    else if (own && t.type === TransactionType.EXPENSE) expense.add(t.amount);
    else if (t.type === TransactionType.TRANSFER && includeTransfersInCalc) {
      // transfers in count as income, transfers out as expenses
      if (t.toAccountId === accountId) income.add(t.toAmount ?? t.amount);
      if (own) expense.add(t.amount);
    }
  }
  return { income: income.toMoney(), expense: expense.toMoney() };
}

/** The transactions of each account among `transactions` (its own, then the transfers to it), like `accountTransactions`. */
function byAccount(transactions: readonly Transaction[]): (accountId: string) => Transaction[] {
  const own = new Map<string, Transaction[]>();
  const transfersTo = new Map<string, Transaction[]>();
  const add = (map: Map<string, Transaction[]>, key: string, t: Transaction) => {
    const list = map.get(key);
    if (list != null) list.push(t);
    else map.set(key, [t]);
  };
  for (const t of transactions) {
    add(own, t.accountId, t);
    if (t.type === TransactionType.TRANSFER && t.toAccountId != null) add(transfersTo, t.toAccountId, t);
  }
  return (accountId) => [...(own.get(accountId) ?? []), ...(transfersTo.get(accountId) ?? [])];
}

/** An account with its numbers (Kotlin `AccountData`). */
export interface AccountData {
  readonly account: ValidAccount;
  /** all-time balance, account currency */
  readonly balance: number;
  /** the balance in the base currency (accounts in another currency only; null when it can't be converted) */
  readonly balanceBaseCurrency: number | null;
  /** income / expenses in the given range, account currency */
  readonly monthlyIncome: number;
  readonly monthlyExpenses: number;
}

/**
 * Kotlin `AccountDataAct`: the numbers of each account, in the order given; an account balance that can't be converted
 * puts its currency into `missing`.
 */
export async function accountsData(
  accounts: readonly ValidAccount[],
  baseCurrency: string,
  range: ClosedTimeRange,
  includeTransfersInCalc = false,
  missing?: MissingRates,
  balances?: AccountBalances,
): Promise<AccountData[]> {
  const allBalances = balances ?? (await accountBalances());
  // one read of the range for every account
  const inRange = byAccount(await findTransactionsBetween(range.from, range.to));
  const result: AccountData[] = [];
  for (const account of accounts) {
    const balance = allBalances.get(account.id) ?? Money.ZERO;
    let balanceBaseCurrency: Money | null = null;
    if (account.currency !== baseCurrency) {
      const data = { baseCurrency, fromCurrency: account.currency };
      balanceBaseCurrency = await exchange(data, balance);
      if (balanceBaseCurrency == null) await recordMissingRate(missing, data, balance);
    }
    const { income, expense } = incomeExpenseOf(inRange(account.id), account.id, includeTransfersInCalc);
    result.push({
      account,
      balance: balance.toNumber(),
      balanceBaseCurrency: balanceBaseCurrency?.toNumber() ?? null,
      monthlyIncome: income.toNumber(),
      monthlyExpenses: expense.toNumber(),
    });
  }
  return result;
}

export interface WalletBalanceInput {
  readonly baseCurrency: string;
  /** the currency of the result; defaults to the base currency */
  readonly balanceCurrency?: string;
  /** the all-time balances (`accountBalances`), when the caller has them */
  readonly balances?: AccountBalances;
  /** also count the accounts excluded from the balance */
  readonly withExcluded?: boolean;
  /** collects the currencies left out (no exchange rate) */
  readonly missing?: MissingRates;
}

/**
 * Kotlin `CalcWalletBalanceAct`: the sum of the accounts' balances in `balanceCurrency`; a balance that can't be
 * converted is left out (its currency goes into `input.missing`).
 */
export async function walletBalance(input: WalletBalanceInput): Promise<Money> {
  const { baseCurrency, withExcluded = false } = input;
  const balanceCurrency = input.balanceCurrency ?? baseCurrency;
  const balances = input.balances ?? (await accountBalances());
  let total = Money.ZERO;
  for (const account of await findAll()) {
    if (!withExcluded && !account.includeInBalance) continue;
    if (notBlankTrimmed(account.name) == null) throw new Error('account name cannot be blank');
    const asset = currencyCode(account.currency ?? baseCurrency);
    if (asset == null) throw new Error('account currency cannot be blank');
    const balance = balances.get(account.id) ?? Money.ZERO;
    total = total.plus(
      await exchangeOrZero({ baseCurrency, fromCurrency: asset, toCurrency: balanceCurrency }, balance, input.missing),
    );
  }
  return total;
}

/**
 * Kotlin `CalcIncomeExpenseAct`: the income and expenses in `range` of the accounts included in the balance, each
 * account's sums converted to the base currency (unconvertible = left out, its currency goes into `missing`).
 */
export async function walletIncomeExpense(
  accounts: readonly Account[],
  baseCurrency: string,
  range: ClosedTimeRange,
  missing?: MissingRates,
): Promise<IncomeExpensePair> {
  let income = Money.ZERO;
  let expense = Money.ZERO;
  const inRange = byAccount(await findTransactionsBetween(range.from, range.to));
  for (const account of accounts.filter((it) => it.includeInBalance)) {
    const transactions = inRange(account.id);
    const income_ = new MoneySum();
    const expense_ = new MoneySum();
    for (const t of transactions) {
      if (t.accountId !== account.id) continue;
      if (t.type === TransactionType.INCOME) income_.add(t.amount);
      else if (t.type === TransactionType.EXPENSE) expense_.add(t.amount);
    }
    const accIncome = income_.toMoney();
    const accExpense = expense_.toMoney();
    const fromCurrency = account.currency ?? baseCurrency;
    income = income.plus(await exchangeOrZero({ baseCurrency, fromCurrency }, accIncome, missing));
    expense = expense.plus(await exchangeOrZero({ baseCurrency, fromCurrency }, accExpense, missing));
  }
  return { income, expense };
}
