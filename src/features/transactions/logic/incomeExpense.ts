/**
 * Income / expense totals of transactions in the base currency (Kotlin `CalcTrnsIncomeExpenseAct` +
 * `WalletValueFunctions`, and over transaction items — Kotlin's legacy `Transaction` — `LegacyCalcTrnsIncomeExpenseAct` +
 * `WalletValueFunctionsLegacy`), plus the per-transaction exchange helpers (`ExchangeTrns`) the history and due
 * payments use. Money is summed like Kotlin's `BigDecimal` (`Money`), transaction by transaction.
 *
 * The transactions are in repository form (`transactionRules`): `amount` is the domain value, a transfer's `toAmount`
 * its destination value.
 *
 * Kotlin quirks kept:
 * - `calcTrnsIncomeExpense`: a transfer *into* one of the accounts counts its source amount in the source account's
 *   currency (`transferIncome`), not the destination amount; the items variant uses the destination amount/currency.
 * - an account not in `accounts` means the base currency (`trnCurrency`).
 */
import { Money, MoneySum } from '@fern/core/money/decimal';
import { exchangeOrZero, type MissingRates, newRateCache, sameCurrency } from '@fern/core/money/exchange';
import { findById as findAccountRow, type Account } from '@fern/features/accounts/data/accounts';
import type { TransactionItem } from './transactionItem';
import { TransactionType, type Transaction } from './transactionRules';

export interface IncomeExpensePair {
  readonly income: Money;
  readonly expense: Money;
}

export interface IncomeExpenseTransferPair extends IncomeExpensePair {
  readonly transferIncome: Money;
  readonly transferExpense: Money;
}

export const ZERO_INCOME_EXPENSE: IncomeExpenseTransferPair = {
  income: Money.ZERO,
  expense: Money.ZERO,
  transferIncome: Money.ZERO,
  transferExpense: Money.ZERO,
};

/** The domain value of a transaction in repository form (a transfer's source amount). */
export const trnValue = (t: Transaction): Money => Money.of(t.amount);

/** A transfer's destination value (repository form: always set for transfers). */
export const trnToValue = (t: Transaction): Money => Money.of(t.toAmount ?? t.amount);

/** Kotlin `trnCurrency`: the account's currency in `accounts`, else the base currency. */
export function trnCurrency(accountId: string, accounts: readonly Account[], baseCurrency: string): string {
  const account = accounts.find((it) => it.id === accountId);
  return account?.currency ?? baseCurrency;
}

/**
 * Kotlin `exchangeInBaseCurrency(transaction, ExchangeTrnArgument)`: the amount of an account's transaction in the
 * base currency, the account looked up by id in the table (`AccountDao.findById`, deleted rows included; a missing
 * account converts to zero). The returned function remembers the accounts it looked up (one computation). An amount
 * without an exchange rate converts to zero (left out) and its currency goes into `missing`.
 */
export interface BaseCurrencyExchanger {
  (accountId: string, amount: Money): Promise<Money>;
  /** Whether the account's amounts are in the base currency already (converting returns them as they are). */
  readonly inBase?: (accountId: string) => Promise<boolean>;
}

export function baseCurrencyExchanger(baseCurrency: string, missing?: MissingRates): BaseCurrencyExchanger {
  const currencies = new Map<string, string | null>();
  const rates = newRateCache();
  const currencyOf = async (accountId: string) => {
    let fromCurrency = currencies.get(accountId);
    if (fromCurrency === undefined) {
      const account = await findAccountRow(accountId);
      fromCurrency = account != null ? (account.currency ?? baseCurrency) : null;
      currencies.set(accountId, fromCurrency);
    }
    return fromCurrency;
  };
  const exchanger = async (accountId: string, amount: Money) =>
    exchangeOrZero({ baseCurrency, fromCurrency: await currencyOf(accountId) }, amount, missing, rates);
  return Object.assign(exchanger, {
    inBase: async (accountId: string) => sameCurrency(await currencyOf(accountId), baseCurrency),
  });
}

/**
 * Adds an account's `amount` in the base currency to `sum`: as it is when it's in the base currency already (no
 * decimal.js per amount), else converted.
 */
export async function addInBaseCurrency(
  sum: MoneySum,
  exchangeToBase: BaseCurrencyExchanger,
  accountId: string,
  amount: number,
): Promise<void> {
  if ((await exchangeToBase.inBase?.(accountId)) === true) sum.add(amount);
  else sum.addMoney(await exchangeToBase(accountId, Money.of(amount)));
}

/** Kotlin `sumTrns(transactions, ::exchangeInBaseCurrency, arg)`: ZERO + each amount in the base currency. */
export async function sumInBaseCurrency(
  transactions: readonly Pick<Transaction, 'accountId' | 'amount'>[],
  exchangeToBase: BaseCurrencyExchanger,
): Promise<Money> {
  const sum = new MoneySum();
  for (const t of transactions) await addInBaseCurrency(sum, exchangeToBase, t.accountId, t.amount);
  return sum.toMoney();
}

/**
 * Kotlin `CalcTrnsIncomeExpenseAct`: income, expense, transfers in / out of `accounts`, in the base currency. An
 * amount without an exchange rate is left out; income / expenses note its currency in `missing`, transfers in
 * `transfersMissing` (the same set by default; a caller that doesn't show the transfer sums passes none).
 */
export async function calcTrnsIncomeExpense(
  transactions: readonly Transaction[],
  accounts: readonly Account[],
  baseCurrency: string,
  missing?: MissingRates,
  transfersMissing: MissingRates | undefined = missing,
): Promise<IncomeExpenseTransferPair> {
  const rates = newRateCache();
  const inBaseNoting = (t: Transaction, noteIn: MissingRates | undefined) =>
    exchangeOrZero(
      { baseCurrency, fromCurrency: trnCurrency(t.accountId, accounts, baseCurrency) },
      trnValue(t),
      noteIn,
      rates,
    );
  const accountIds = new Set(accounts.map((it) => it.id));
  // amounts already in the base currency are added as they are (converting returns them unchanged)
  const add = async (sum: MoneySum, t: Transaction, noteIn: MissingRates | undefined) => {
    if (sameCurrency(trnCurrency(t.accountId, accounts, baseCurrency), baseCurrency)) sum.add(t.amount);
    else sum.addMoney(await inBaseNoting(t, noteIn));
  };

  const income = new MoneySum();
  const expense = new MoneySum();
  const transferIncome = new MoneySum();
  const transferExpense = new MoneySum();
  for (const t of transactions) {
    if (t.type === TransactionType.INCOME) await add(income, t, missing);
    else if (t.type === TransactionType.EXPENSE) await add(expense, t, missing);
    else if (t.type === TransactionType.TRANSFER) {
      if (t.toAccountId != null && accountIds.has(t.toAccountId)) await add(transferIncome, t, transfersMissing);
      if (accountIds.has(t.accountId)) await add(transferExpense, t, transfersMissing);
    }
  }
  return {
    income: income.toMoney(),
    expense: expense.toMoney(),
    transferIncome: transferIncome.toMoney(),
    transferExpense: transferExpense.toMoney(),
  };
}

/**
 * Kotlin `LegacyCalcTrnsIncomeExpenseAct` (transaction items, e.g. a list handed over from the report): like
 * `calcTrnsIncomeExpense`, but a transfer in counts its destination amount in the destination account's currency.
 * Amounts without an exchange rate are left out; income / expenses note their currency in `missing`, transfers in
 * `transfersMissing` (the same set by default; a caller that doesn't show the transfer sums passes none).
 */
export async function itemsIncomeExpense(
  transactions: readonly TransactionItem[],
  accounts: readonly Account[],
  baseCurrency: string,
  missing?: MissingRates,
  transfersMissing: MissingRates | undefined = missing,
): Promise<IncomeExpenseTransferPair> {
  const rates = newRateCache();
  const inBaseNoting = (accountId: string, amount: number, noteIn: MissingRates | undefined) =>
    exchangeOrZero(
      { baseCurrency, fromCurrency: trnCurrency(accountId, accounts, baseCurrency) },
      Money.of(amount),
      noteIn,
      rates,
    );
  const accountIds = new Set(accounts.map((it) => it.id));
  // amounts already in the base currency are added as they are (converting returns them unchanged)
  const add = async (sum: MoneySum, accountId: string, amount: number, noteIn: MissingRates | undefined) => {
    if (sameCurrency(trnCurrency(accountId, accounts, baseCurrency), baseCurrency)) sum.add(amount);
    else sum.addMoney(await inBaseNoting(accountId, amount, noteIn));
  };

  const income = new MoneySum();
  const expense = new MoneySum();
  const transferIncome = new MoneySum();
  const transferExpense = new MoneySum();
  for (const t of transactions) {
    if (t.type === TransactionType.INCOME) await add(income, t.accountId, t.amount, missing);
    else if (t.type === TransactionType.EXPENSE) await add(expense, t.accountId, t.amount, missing);
    else if (t.type === TransactionType.TRANSFER) {
      if (t.toAccountId != null && accountIds.has(t.toAccountId)) {
        await add(transferIncome, t.toAccountId, t.toAmount, transfersMissing);
      }
      if (accountIds.has(t.accountId)) await add(transferExpense, t.accountId, t.amount, transfersMissing);
    }
  }
  return {
    income: income.toMoney(),
    expense: expense.toMoney(),
    transferIncome: transferIncome.toMoney(),
    transferExpense: transferExpense.toMoney(),
  };
}
