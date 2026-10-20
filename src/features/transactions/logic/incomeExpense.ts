/**
 * Income / expense totals of transactions in the base currency (Kotlin `CalcTrnsIncomeExpenseAct` +
 * `WalletValueFunctions`, and the legacy-`Transaction` variants `LegacyCalcTrnsIncomeExpenseAct` +
 * `WalletValueFunctionsLegacy`), plus the per-transaction exchange helpers (`ExchangeTrns`) the history and due
 * payments use. Money is summed like Kotlin's `BigDecimal` (`Money`), transaction by transaction.
 *
 * The transactions are in repository form (`transactionRules`): `amount` is the domain value, a transfer's `toAmount`
 * its destination value.
 *
 * Kotlin quirks kept:
 * - `calcTrnsIncomeExpense`: a transfer *into* one of the accounts counts its source amount in the source account's
 *   currency (`transferIncome`), not the destination amount; the legacy variant uses the destination amount/currency.
 * - an account not in `accounts` means the base currency (`trnCurrency`).
 */
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { Money } from '@ivy/core/money/decimal';
import { exchangeOrZero } from '@ivy/core/money/exchange';
import { findById as findAccountRow, type Account } from '@ivy/features/accounts/data/accounts';
import type { BigDecimal } from '@ivy/java/math';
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

/** A legacy `Transaction` amount (`BigDecimal`) as `Money` (same value and scale). */
export const legacyAmount = (amount: BigDecimal): Money => Money.exact(amount.value.toFixed(), amount.scale);

/** Kotlin `trnCurrency`: the account's currency in `accounts`, else the base currency. */
export function trnCurrency(accountId: string, accounts: readonly Account[], baseCurrency: string): string {
  const account = accounts.find((it) => it.id === accountId);
  return account?.currency ?? baseCurrency;
}

/**
 * Kotlin `exchangeInBaseCurrency(transaction, ExchangeTrnArgument)`: the amount of an account's transaction in the
 * base currency, the account looked up by id in the table (`AccountDao.findById`, deleted rows included; a missing
 * account converts to zero). The returned function remembers the accounts it looked up (one computation).
 */
export function baseCurrencyExchanger(baseCurrency: string): (accountId: string, amount: Money) => Promise<Money> {
  const currencies = new Map<string, string | null>();
  return async (accountId, amount) => {
    let fromCurrency = currencies.get(accountId);
    if (fromCurrency === undefined) {
      const account = await findAccountRow(accountId);
      fromCurrency = account != null ? (account.currency ?? baseCurrency) : null;
      currencies.set(accountId, fromCurrency);
    }
    return exchangeOrZero({ baseCurrency, fromCurrency }, amount);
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

/** Kotlin `CalcTrnsIncomeExpenseAct`: income, expense, transfers in / out of `accounts`, in the base currency. */
export async function calcTrnsIncomeExpense(
  transactions: readonly Transaction[],
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const inBase = (t: Transaction) =>
    exchangeOrZero({ baseCurrency, fromCurrency: trnCurrency(t.accountId, accounts, baseCurrency) }, trnValue(t));
  const hasAccount = (id: string | null) => accounts.some((it) => it.id === id);

  let { income, expense, transferIncome, transferExpense } = ZERO_INCOME_EXPENSE;
  for (const t of transactions) {
    const transfer = t.type === TransactionType.TRANSFER;
    income = income.plus(t.type === TransactionType.INCOME ? await inBase(t) : Money.ZERO);
    expense = expense.plus(t.type === TransactionType.EXPENSE ? await inBase(t) : Money.ZERO);
    transferIncome = transferIncome.plus(transfer && hasAccount(t.toAccountId) ? await inBase(t) : Money.ZERO);
    transferExpense = transferExpense.plus(transfer && hasAccount(t.accountId) ? await inBase(t) : Money.ZERO);
  }
  return { income, expense, transferIncome, transferExpense };
}

/**
 * Kotlin `LegacyCalcTrnsIncomeExpenseAct` (legacy `Transaction`s, e.g. a list handed over from the report): like
 * `calcTrnsIncomeExpense`, but a transfer in counts its destination amount in the destination account's currency.
 */
export async function legacyCalcTrnsIncomeExpense(
  transactions: readonly LegacyTransaction[],
  accounts: readonly Account[],
  baseCurrency: string,
): Promise<IncomeExpenseTransferPair> {
  const inBase = (accountId: string, amount: BigDecimal) =>
    exchangeOrZero(
      { baseCurrency, fromCurrency: trnCurrency(accountId, accounts, baseCurrency) },
      legacyAmount(amount),
    );
  const hasAccount = (id: string | null) => accounts.some((it) => it.id === id);

  let { income, expense, transferIncome, transferExpense } = ZERO_INCOME_EXPENSE;
  for (const t of transactions) {
    const transfer = t.type === TransactionType.TRANSFER;
    income = income.plus(t.type === TransactionType.INCOME ? await inBase(t.accountId, t.amount) : Money.ZERO);
    expense = expense.plus(t.type === TransactionType.EXPENSE ? await inBase(t.accountId, t.amount) : Money.ZERO);
    transferIncome = transferIncome.plus(
      transfer && hasAccount(t.toAccountId) ? await inBase(t.toAccountId ?? t.accountId, t.toAmount) : Money.ZERO,
    );
    transferExpense = transferExpense.plus(
      transfer && hasAccount(t.accountId) ? await inBase(t.accountId, t.amount) : Money.ZERO,
    );
  }
  return { income, expense, transferIncome, transferExpense };
}
