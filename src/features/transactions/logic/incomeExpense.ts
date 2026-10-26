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
import { Money } from '@fern/core/money/decimal';
import { exchangeOrZero, type MissingRates, newRateCache } from '@fern/core/money/exchange';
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
export function baseCurrencyExchanger(
  baseCurrency: string,
  missing?: MissingRates,
): (accountId: string, amount: Money) => Promise<Money> {
  const currencies = new Map<string, string | null>();
  const rates = newRateCache();
  return async (accountId, amount) => {
    let fromCurrency = currencies.get(accountId);
    if (fromCurrency === undefined) {
      const account = await findAccountRow(accountId);
      fromCurrency = account != null ? (account.currency ?? baseCurrency) : null;
      currencies.set(accountId, fromCurrency);
    }
    return exchangeOrZero({ baseCurrency, fromCurrency }, amount, missing, rates);
  };
}

/** Kotlin `sumTrns(transactions, ::exchangeInBaseCurrency, arg)`: ZERO + each amount in the base currency. */
export async function sumInBaseCurrency(
  transactions: readonly Transaction[],
  exchangeToBase: (accountId: string, amount: Money) => Promise<Money>,
): Promise<Money> {
  let sum = Money.ZERO;
  for (const t of transactions) sum = sum.plus(await exchangeToBase(t.accountId, trnValue(t)));
  return sum;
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
  const inBase = (t: Transaction) => inBaseNoting(t, missing);
  const transferInBase = (t: Transaction) => inBaseNoting(t, transfersMissing);
  const hasAccount = (id: string | null) => accounts.some((it) => it.id === id);

  let { income, expense, transferIncome, transferExpense } = ZERO_INCOME_EXPENSE;
  for (const t of transactions) {
    const transfer = t.type === TransactionType.TRANSFER;
    income = income.plus(t.type === TransactionType.INCOME ? await inBase(t) : Money.ZERO);
    expense = expense.plus(t.type === TransactionType.EXPENSE ? await inBase(t) : Money.ZERO);
    transferIncome = transferIncome.plus(transfer && hasAccount(t.toAccountId) ? await transferInBase(t) : Money.ZERO);
    transferExpense = transferExpense.plus(transfer && hasAccount(t.accountId) ? await transferInBase(t) : Money.ZERO);
  }
  return { income, expense, transferIncome, transferExpense };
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
  const inBase = (accountId: string, amount: number) => inBaseNoting(accountId, amount, missing);
  const transferInBase = (accountId: string, amount: number) => inBaseNoting(accountId, amount, transfersMissing);
  const hasAccount = (id: string | null) => accounts.some((it) => it.id === id);

  let { income, expense, transferIncome, transferExpense } = ZERO_INCOME_EXPENSE;
  for (const t of transactions) {
    const transfer = t.type === TransactionType.TRANSFER;
    income = income.plus(t.type === TransactionType.INCOME ? await inBase(t.accountId, t.amount) : Money.ZERO);
    expense = expense.plus(t.type === TransactionType.EXPENSE ? await inBase(t.accountId, t.amount) : Money.ZERO);
    transferIncome = transferIncome.plus(
      transfer && hasAccount(t.toAccountId)
        ? await transferInBase(t.toAccountId ?? t.accountId, t.toAmount)
        : Money.ZERO,
    );
    transferExpense = transferExpense.plus(
      transfer && hasAccount(t.accountId) ? await transferInBase(t.accountId, t.amount) : Money.ZERO,
    );
  }
  return { income, expense, transferIncome, transferExpense };
}
