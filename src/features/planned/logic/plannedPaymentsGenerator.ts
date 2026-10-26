/**
 * The planned transactions of a rule (Kotlin `PlannedPaymentsGenerator`): after a rule is saved, its not-yet-happened
 * transactions are replaced — one for a one-time rule (unless it already has one), up to 72 over 3 years for a
 * recurring rule. An occurrence that was paid (`paidForDateTime`) or skipped (a deleted row, `dueDate`) isn't generated
 * again; paid / skipped ones that match no occurrence (the schedule changed) skip the first N occurrences, like Kotlin
 * did for every paid one. NOTE: Kotlin only counted (paying the 5th month first dropped the 1st) and forgot skips (they
 * were deleted). Each transaction is written through the repository rules (`writeTransaction`), so e.g. a transfer
 * rule generates nothing.
 *
 * Kotlin quirks kept: a rule without `startDate` throws (`!!`) right after the old transactions are deleted; a
 * recurring rule without `intervalN` / `intervalType` throws. NOTE(port): the writes run in one database transaction,
 * so such a failure leaves the table unchanged (Kotlin kept the deletion and the first transaction). The editor never saves such a rule.
 *
 * The due dates are the start date plus 1, 2, 3, … intervals in calendar units in the app zone (`incrementDate`), each
 * counted from the start: a monthly rule on Jan 31 09:00 is due Feb 29 09:00, Mar 31 09:00, Apr 30 09:00, …; a daily
 * one at 02:30 is due 03:30 on a spring-forward day and 02:30 again after it. NOTE: Kotlin stepped from the previous
 * due date (Jan 31 → Feb 29 → Mar 29 → … stuck on the 29th; 02:30 → 03:30 for good after a DST gap) and stepped
 * months / years in UTC (one-zone rule).
 */
import * as Crypto from 'expo-crypto';
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@fern/core/db/database';
import { incrementDate } from '@fern/core/time/period';
import * as transactions from '@fern/features/transactions/data/transactions';
import { findByRecurringRuleId, writeTransaction } from '@fern/features/transactions/logic/transactionRules';
import type { PlannedPaymentRule } from '../data/plannedPaymentRules';

const GENERATED_INSTANCES_LIMIT = 72;
/** guard for a rule that never advances (interval 0 or negative) */
const MAX_SLOTS = 10_000;
/** 3 years (365 days each) */
const GENERATION_SECONDS = 94_608_000;

/** Kotlin `!!` */
function required<T>(value: T | null, name: string): T {
  if (value == null) throw new Error(`NullPointerException: ${name}`);
  return value;
}

/** Kotlin `generate(rule)` */
export async function generatePlannedPayments(rule: PlannedPaymentRule, db: Db = appDb): Promise<void> {
  await db.transaction(async (tx) => {
    // delete all not happened transactions (the skipped ones stay, see `findSkippedByRecurringRuleId`)
    await transactions.deleteUnskippedPlannedByRecurringRuleId(rule.id, tx);

    if (rule.oneTime) {
      await generateOneTime(rule, tx);
    } else {
      await generateRecurring(rule, tx);
    }
  });
}

async function generateOneTime(rule: PlannedPaymentRule, tx: Db): Promise<void> {
  const trns = await findByRecurringRuleId(rule.id, tx);
  if (trns.length === 0) {
    await generateTransaction(rule, required(rule.startDate, 'startDate'), tx);
  }
}

async function generateRecurring(rule: PlannedPaymentRule, tx: Db): Promise<void> {
  const startDate = required(rule.startDate, 'startDate');
  const endDate = startDate.plusSeconds(GENERATION_SECONDS);

  // the occurrences in the window: the start date plus 1, 2, 3, … intervals
  const slots: Instant[] = [];
  for (let step = 1, date = startDate; date.isBefore(endDate); step++) {
    slots.push(date);
    const intervalN = required(rule.intervalN, 'intervalN');
    date = incrementDate(required(rule.intervalType, 'intervalType'), startDate, intervalN * step);
    if (slots.length > MAX_SLOTS) break;
  }

  // done occurrences: paid (their due date is `paidForDateTime`) or skipped (deleted rows, `dueDate`)
  const done = [
    ...(await findByRecurringRuleId(rule.id, tx)).map((it) => it.paidForDateTime),
    ...(await transactions.findSkippedByRecurringRuleId(rule.id, tx)).map((it) => it.dueDate),
  ];
  const slotTimes = new Set(slots.map((it) => it.toEpochMilli()));
  const doneTimes = new Set<number>();
  // done ones that match no occurrence (paid without a due date, or before the schedule changed) skip the first ones
  let trnsToSkip = 0;
  for (const it of done) {
    if (it != null && slotTimes.has(it.toEpochMilli())) doneTimes.add(it.toEpochMilli());
    else trnsToSkip++;
  }

  let generatedTransactions = 0;
  for (const date of slots) {
    if (generatedTransactions >= GENERATED_INSTANCES_LIMIT) break;
    if (doneTimes.has(date.toEpochMilli())) continue;
    if (trnsToSkip > 0) {
      trnsToSkip--;
    } else {
      await generateTransaction(rule, date, tx);
      generatedTransactions++;
    }
  }
}

async function generateTransaction(rule: PlannedPaymentRule, dueDate: Instant, tx: Db): Promise<void> {
  await writeTransaction(
    {
      accountId: rule.accountId,
      type: rule.type,
      amount: rule.amount,
      toAccountId: null,
      toAmount: rule.amount,
      title: rule.title,
      description: rule.description,
      dateTime: null,
      categoryId: rule.categoryId,
      dueDate,
      recurringRuleId: rule.id,
      paidForDateTime: null,
      attachmentUrl: null,
      loanId: null,
      loanRecordId: null,
      isSynced: false,
      isDeleted: false,
      id: Crypto.randomUUID(),
    },
    tx,
  );
}
