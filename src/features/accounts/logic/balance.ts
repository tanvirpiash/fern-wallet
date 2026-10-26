/**
 * Account and wallet numbers (Kotlin `AccTrnsAct`, `CalcAccBalanceAct`, `CalcAccIncomeExpenseAct`, `AccountDataAct`,
 * `CalcWalletBalanceAct`, `CalcIncomeExpenseAct` + `AccountValueFunctions`): balances and income / expenses summed
 * like Kotlin's `BigDecimal` (`Money`) over the transactions in repository form (`transactionRules`).
 *
 * Kotlin quirks kept:
 * - an account's transactions are the ones from it followed by the ones whose `toAccountId` is it — the latter by the
 *   raw column, so a non-transfer row with a stale `toAccountId` is counted too (as its own income / expense);
 * - the balance counts every expense / income it gets as the account's own;
 * - `walletBalance` throws when an account has a blank name or a blank currency (Kotlin `error(…)`); it converts the
 *   account's normalized currency with the base currency as given;
 * - `walletIncomeExpense` converts with the account's currency as stored.
 */
import { appDb, type Db } from '@fern/core/db/database';
import { Money } from '@fern/core/money/decimal';
import { currencyCode } from '@fern/core/money/currency';
import { exchange, exchangeOrZero, recordMissingRate, type MissingRates } from '@fern/core/money/exchange';
import { allTimeRange, type ClosedTimeRange } from '@fern/core/time/period';
import { notBlankTrimmed } from '@fern/core/values';
import type { IncomeExpensePair } from '@fern/features/transactions/logic/incomeExpense';
import { trnToValue, trnValue } from '@fern/features/transactions/logic/incomeExpense';
import {
  findByAccountAndBetween,
  findToAccountAndBetween,
  TransactionType,
  type Transaction,
} from '@fern/features/transactions/logic/transactionRules';
import { findAll, type Account } from '../data/accounts';
import type { ValidAccount } from './accounts';

/** Kotlin `AccTrnsAct`: the account's transactions dated in `range`, then the ones to it. */
export async function accountTransactions(
  accountId: string,
  range: ClosedTimeRange,
  db: Db = appDb,
): Promise<Transaction[]> {
  return [
    ...(await findByAccountAndBetween(accountId, range.from, range.to, db)),
    ...(await findToAccountAndBetween(accountId, range.from, range.to, db)),
  ];
}

/** Kotlin `AccountValueFunctions.balance`: what a transaction adds to the account's balance. */
function balanceValue(t: Transaction, accountId: string): Money {
  switch (t.type) {
    case TransactionType.TRANSFER:
      if (t.accountId === accountId) {
        // to another account / to itself
        return t.toAccountId !== accountId ? trnValue(t).negate() : trnToValue(t).minus(trnValue(t));
      }
      return t.toAccountId === accountId ? trnToValue(t) : Money.ZERO;
    case TransactionType.EXPENSE:
      return trnValue(t).negate();
    case TransactionType.INCOME:
      return trnValue(t);
  }
}

/** Kotlin `CalcAccBalanceAct`: the balance of the account's transactions in `range` (all time by default). */
export async function accountBalance(
  accountId: string,
  range: ClosedTimeRange | null = null,
  db: Db = appDb,
): Promise<Money> {
  const transactions = await accountTransactions(accountId, range ?? allTimeRange(), db);
  return Money.sum(transactions, (it) => balanceValue(it, accountId));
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
  const transactions = await accountTransactions(accountId, range ?? allTimeRange());
  const own = (t: Transaction, type: TransactionType) => t.accountId === accountId && t.type === type;
  const income = Money.sum(transactions, (t) => (own(t, TransactionType.INCOME) ? trnValue(t) : Money.ZERO));
  const expense = Money.sum(transactions, (t) => (own(t, TransactionType.EXPENSE) ? trnValue(t) : Money.ZERO));
  const transferIncome = Money.sum(transactions, (t) =>
    t.type === TransactionType.TRANSFER && t.toAccountId === accountId ? trnToValue(t) : Money.ZERO,
  );
  const transferExpense = Money.sum(transactions, (t) => (own(t, TransactionType.TRANSFER) ? trnValue(t) : Money.ZERO));
  return {
    income: income.plus(includeTransfersInCalc ? transferIncome : Money.ZERO),
    expense: expense.plus(includeTransfersInCalc ? transferExpense : Money.ZERO),
  };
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
): Promise<AccountData[]> {
  const result: AccountData[] = [];
  for (const account of accounts) {
    const balance = await accountBalance(account.id);
    let balanceBaseCurrency: Money | null = null;
    if (account.currency !== baseCurrency) {
      const data = { baseCurrency, fromCurrency: account.currency };
      balanceBaseCurrency = await exchange(data, balance);
      if (balanceBaseCurrency == null) await recordMissingRate(missing, data, balance);
    }
    const { income, expense } = await accountIncomeExpense(account.id, range, includeTransfersInCalc);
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
  /** all time by default */
  readonly range?: ClosedTimeRange | null;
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
  const { baseCurrency, range = null, withExcluded = false } = input;
  const balanceCurrency = input.balanceCurrency ?? baseCurrency;
  let total = Money.ZERO;
  for (const account of await findAll()) {
    if (!withExcluded && !account.includeInBalance) continue;
    if (notBlankTrimmed(account.name) == null) throw new Error('account name cannot be blank');
    const asset = currencyCode(account.currency ?? baseCurrency);
    if (asset == null) throw new Error('account currency cannot be blank');
    const balance = await accountBalance(account.id, range);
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
  for (const account of accounts.filter((it) => it.includeInBalance)) {
    const transactions = await accountTransactions(account.id, range);
    const own = (t: Transaction, type: TransactionType) => t.accountId === account.id && t.type === type;
    const accIncome = Money.sum(transactions, (t) => (own(t, TransactionType.INCOME) ? trnValue(t) : Money.ZERO));
    const accExpense = Money.sum(transactions, (t) => (own(t, TransactionType.EXPENSE) ? trnValue(t) : Money.ZERO));
    const fromCurrency = account.currency ?? baseCurrency;
    income = income.plus(await exchangeOrZero({ baseCurrency, fromCurrency }, accIncome, missing));
    expense = expense.plus(await exchangeOrZero({ baseCurrency, fromCurrency }, accExpense, missing));
  }
  return { income, expense };
}
