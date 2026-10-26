/**
 * Planned payments (Kotlin `PlannedPaymentsLogic` + `PlannedPaymentsViewModel.start()`): the list screen's data, the
 * totals in the base currency (one-time rules as is, recurring rules per month), the planned amount of a period, and
 * paying / skipping a planned transaction.
 *
 * Kotlin quirks kept: the totals read the raw tables (`*Dao`, not the repository rules) and convert with the
 * deprecated exchange helper (`sumInBaseCurrency`: codes compared as stored). A rule / transaction without an exchange
 * rate is left out of the totals; its currency is listed in `missingCurrencies` (user decision 2026-10-25).
 */
import { type Db, transaction } from '@fern/core/db/database';
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import { nowInstant } from '@fern/core/time/clock';
import { type FromToTimeRange, rangeFrom, rangeTo } from '@fern/core/time/period';
import * as accounts from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { findAllCategories, type Category } from '@fern/features/categories/logic/categories';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import {
  accountAmountInBaseCurrency,
  accountCurrencies,
  sumInBaseCurrency,
  type AccountCurrencies,
} from '@fern/features/exchange-rates/logic/exchangeRates';
import * as settings from '@fern/features/settings/data/settings';
import * as transactions from '@fern/features/transactions/data/transactions';
import { writeTransaction, type Transaction } from '@fern/features/transactions/logic/transactionRules';
import * as rules from '../data/plannedPaymentRules';
import { IntervalType, TransactionType, type PlannedPaymentRule } from '../data/plannedPaymentRules';

/** Every table `loadPlannedPayments` reads. */
export const PLANNED_PAYMENTS_TABLES = [
  rules.PLANNED_PAYMENT_RULES_TABLE,
  accounts.ACCOUNTS_TABLE,
  CATEGORIES_TABLE,
  settings.SETTINGS_TABLE,
  EXCHANGE_RATES_TABLE,
] as const;

export interface PlannedPayments {
  readonly currency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly accounts.Account[];
  readonly oneTime: readonly rules.PlannedPaymentRule[];
  readonly oneTimeIncome: number;
  readonly oneTimeExpenses: number;
  readonly recurring: readonly rules.PlannedPaymentRule[];
  readonly recurringIncome: number;
  readonly recurringExpenses: number;
  /** currencies left out of the totals (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

export async function loadPlannedPayments(): Promise<PlannedPayments> {
  const currency = (await settings.findFirst()).currency;
  const categories = await findAllCategories();
  const accountList = await accounts.findAll();
  const oneTime = await rules.findAllByOneTime(true);
  const recurring = await rules.findAllByOneTime(false);
  const missing: MissingRates = new Set();
  return {
    currency,
    categories,
    accounts: accountList,
    oneTime,
    recurring,
    oneTimeIncome: await oneTimeIncome(missing),
    oneTimeExpenses: await oneTimeExpenses(missing),
    recurringIncome: await recurringIncome(missing),
    recurringExpenses: await recurringExpenses(missing),
    missingCurrencies: missingCurrencies(missing),
  };
}

// ---------------------------------------------------------------- totals (Kotlin PlannedPaymentsLogic)

const AVG_DAYS_IN_MONTH = 30.436875;

/**
 * Kotlin `plannedPaymentsAmountFor(range)`: the planned (due) transactions of the range in the base currency, income
 * positive, expenses negative, transfers 0 (raw rows: every not-deleted row with a due date in the range).
 */
export async function plannedPaymentsAmountFor(range: FromToTimeRange, missing?: MissingRates): Promise<number> {
  const baseCurrency = (await settings.findFirst()).currency;
  const currencies = await accountCurrencies();

  const dueTrns = await transactions.findAllDueToBetween(rangeFrom(range), rangeTo(range));
  let sum = 0;
  for (const it of dueTrns) {
    if (it.type === TransactionType.TRANSFER) continue; // transfers count 0
    const amount = (await accountAmountInBaseCurrency(it.amount, it.accountId, baseCurrency, currencies, missing)) ?? 0;
    switch (it.type) {
      case TransactionType.INCOME:
        sum += amount;
        break;
      case TransactionType.EXPENSE:
        sum += -amount;
        break;
    }
  }
  return sum;
}

const ofType = (list: readonly PlannedPaymentRule[], type: TransactionType) => list.filter((it) => it.type === type);

/** Kotlin `oneTimeIncome()` */
export async function oneTimeIncome(missing?: MissingRates): Promise<number> {
  return sumInBaseCurrency(ofType(await rules.findAllByOneTime(true), TransactionType.INCOME), missing);
}

/** Kotlin `oneTimeExpenses()` */
export async function oneTimeExpenses(missing?: MissingRates): Promise<number> {
  return sumInBaseCurrency(ofType(await rules.findAllByOneTime(true), TransactionType.EXPENSE), missing);
}

/** Kotlin `recurringIncome()` (per month) */
export async function recurringIncome(missing?: MissingRates): Promise<number> {
  return sumRecurringForMonthInBaseCurrency(
    ofType(await rules.findAllByOneTime(false), TransactionType.INCOME),
    missing,
  );
}

/** Kotlin `recurringExpenses()` (per month) */
export async function recurringExpenses(missing?: MissingRates): Promise<number> {
  return sumRecurringForMonthInBaseCurrency(
    ofType(await rules.findAllByOneTime(false), TransactionType.EXPENSE),
    missing,
  );
}

async function sumRecurringForMonthInBaseCurrency(
  list: readonly PlannedPaymentRule[],
  missing?: MissingRates,
): Promise<number> {
  const currencies = await accountCurrencies();
  const baseCurrency = (await settings.findFirst()).currency;

  let sum = 0;
  for (const it of list) {
    sum += await amountForMonthInBaseCurrency(it, baseCurrency, currencies, missing);
  }
  return sum;
}

/**
 * Kotlin `amountForMonthInBaseCurrency`: a recurring rule's amount per month (rules without a valid interval as is);
 * 0 without an exchange rate (left out).
 */
async function amountForMonthInBaseCurrency(
  plannedPayment: PlannedPaymentRule,
  baseCurrency: string,
  currencies: AccountCurrencies,
  missing?: MissingRates,
): Promise<number> {
  const amountBaseCurrency =
    (await accountAmountInBaseCurrency(
      plannedPayment.amount,
      plannedPayment.accountId,
      baseCurrency,
      currencies,
      missing,
    )) ?? 0;

  if (plannedPayment.oneTime) return amountBaseCurrency;

  const intervalN = plannedPayment.intervalN;
  if (intervalN == null) return amountBaseCurrency;
  if (intervalN <= 0) return amountBaseCurrency;

  switch (plannedPayment.intervalType) {
    case IntervalType.DAY: {
      const monthDiff = 1 / AVG_DAYS_IN_MONTH; // 0.03%
      return amountBaseCurrency / monthDiff / intervalN;
    }
    case IntervalType.WEEK: {
      const monthDiff = 7 / AVG_DAYS_IN_MONTH; // 0.22%
      return amountBaseCurrency / monthDiff / intervalN;
    }
    case IntervalType.MONTH:
      return amountBaseCurrency / intervalN;
    case IntervalType.YEAR:
      return amountBaseCurrency / Math.imul(12, intervalN); // Kotlin Int multiplication
    case null:
      return amountBaseCurrency;
  }
}

// ---------------------------------------------------------------- pay / skip (Kotlin payOrGetLegacy)

/**
 * Skips a planned transaction: an occurrence of a recurring rule is kept as a deleted row (so regenerating the rule
 * doesn't bring it back, see `plannedPaymentsGenerator`), anything else is deleted. NOTE: Kotlin deleted it, and the
 * next save of the rule regenerated it.
 */
async function skipPlanned(t: Transaction, rule: PlannedPaymentRule | null, tx: Db): Promise<void> {
  if (rule != null && !rule.oneTime) {
    await transactions.save({ ...t, dateTime: null, isDeleted: true, isSynced: false }, tx);
  } else {
    await transactions.deleteById(t.id, tx);
  }
}

/**
 * Kotlin `payOrGetLegacy(transaction, skipTransaction)`: pays (expense) / gets (income) a planned transaction now —
 * `paidFor` = its due date, no due date, `dateTime` = now — or, with `skip`, deletes it. A paid one-time rule is
 * deleted. Returns the paid transaction, or null when `transaction` isn't a planned one (nothing happens).
 */
export async function payOrGet(t: Transaction, skip: boolean = false): Promise<Transaction | null> {
  if (t.dueDate == null || t.dateTime != null) return null;

  const paidTransaction: Transaction = {
    ...t,
    paidForDateTime: t.dueDate,
    dueDate: null,
    dateTime: nowInstant(),
    isSynced: false,
  };

  const plannedPaymentRule =
    paidTransaction.recurringRuleId != null ? await rules.findById(paidTransaction.recurringRuleId) : null;

  await transaction(async (tx) => {
    if (skip) {
      await skipPlanned(t, plannedPaymentRule, tx);
    } else {
      await writeTransaction(paidTransaction, tx);
    }

    if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
      // delete paid oneTime planned payment rules
      await rules.deleteById(plannedPaymentRule.id, tx);
    }
  });
  return paidTransaction;
}

/**
 * Kotlin `payOrGetLegacy(transactions, skipTransaction = true)` ("Skip all"): deletes every planned one of
 * `transactions` and the one-time rules they belong to.
 */
export async function skipPlannedPayments(list: readonly Transaction[]): Promise<void> {
  const planned = list.filter((it) => !(it.dueDate == null || it.dateTime != null));
  if (planned.length === 0) return;

  const plannedPaymentRules: (PlannedPaymentRule | null)[] = [];
  for (const it of planned) {
    plannedPaymentRules.push(it.recurringRuleId != null ? await rules.findById(it.recurringRuleId) : null);
  }

  await transaction(async (tx) => {
    for (const [i, it] of planned.entries()) await skipPlanned(it, plannedPaymentRules[i] ?? null, tx);

    for (const plannedPaymentRule of plannedPaymentRules) {
      if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
        // delete paid oneTime planned payment rules
        await rules.deleteById(plannedPaymentRule.id, tx);
      }
    }
  });
}
