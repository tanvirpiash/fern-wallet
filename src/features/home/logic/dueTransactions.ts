/**
 * Upcoming and overdue planned payments (Kotlin `UpcomingAct`, `OverdueAct`, `DueTrnsInfoAct` + `isUpcoming` /
 * `isOverdue`): the transactions due in a range (repository form, by due date) whose due day — in the app zone —
 * is today or later (upcoming) / before today (overdue), with their income and expenses in the base currency.
 *
 * Kotlin quirk kept: a due transaction whose account doesn't exist adds 0 to the totals.
 */
import type { Instant, LocalDate } from '@js-joda/core';
import type { Money } from '@ivy/core/money/decimal';
import type { MissingRates } from '@ivy/core/money/exchange';
import { INSTANT_MIN_SAFE, today, zone } from '@ivy/core/time/clock';
import type { ClosedTimeRange } from '@ivy/core/time/period';
import { baseCurrencyExchanger, sumInBaseCurrency } from '@ivy/features/transactions/logic/incomeExpense';
import { findDueBetween, TransactionType, type Transaction } from '@ivy/features/transactions/logic/transactionRules';

export interface DueTransactions {
  readonly trns: readonly Transaction[];
  readonly income: Money;
  readonly expense: Money;
}

const dueDay = (t: Transaction): LocalDate => (t.dateTime ?? t.dueDate)!.atZone(zone()).toLocalDate();

/** Kotlin `DueTrnsInfoAct`: the due transactions of `range` that pass `dueFilter`, and their totals. */
async function dueTransactions(
  range: ClosedTimeRange,
  baseCurrency: string,
  dueFilter: (dueDay: LocalDate, dateNow: LocalDate) => boolean,
  missing?: MissingRates,
): Promise<DueTransactions> {
  const all = await findDueBetween(range.from, range.to);
  const dateNow = today();
  const trns = all.filter((it) => dueFilter(dueDay(it), dateNow));
  const exchangeToBase = baseCurrencyExchanger(baseCurrency, missing);
  return {
    trns,
    income: await sumInBaseCurrency(
      trns.filter((it) => it.type === TransactionType.INCOME),
      exchangeToBase,
    ),
    expense: await sumInBaseCurrency(
      trns.filter((it) => it.type === TransactionType.EXPENSE),
      exchangeToBase,
    ),
  };
}

/** Kotlin `UpcomingAct`: due in `range`, today or later. */
export function upcomingTransactions(
  range: ClosedTimeRange,
  baseCurrency: string,
  missing?: MissingRates,
): Promise<DueTransactions> {
  return dueTransactions(range, baseCurrency, (day, dateNow) => dateNow.isBefore(day) || dateNow.isEqual(day), missing);
}

/** Kotlin `OverdueAct`: due up to `to`, before today. */
export function overdueTransactions(
  to: Instant,
  baseCurrency: string,
  missing?: MissingRates,
): Promise<DueTransactions> {
  return dueTransactions({ from: INSTANT_MIN_SAFE, to }, baseCurrency, (day, dateNow) => dateNow.isAfter(day), missing);
}
