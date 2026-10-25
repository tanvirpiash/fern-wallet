/**
 * The planned transactions of a rule (Kotlin `PlannedPaymentsGenerator`): after a rule is saved, its not-yet-happened
 * transactions are replaced — one for a one-time rule (unless it already has one), up to 72 over 3 years for a
 * recurring rule (the first N slots are skipped when N of its transactions already happened). Each transaction is
 * written through the repository rules (`writeTransaction`), so e.g. a transfer rule generates nothing.
 *
 * Kotlin quirks kept: a rule without `startDate` throws (`!!`) right after the old transactions are deleted; a
 * recurring rule without `intervalN` / `intervalType` throws after its first transaction. NOTE(port): the writes run
 * in one database transaction, so such a failure now leaves the table unchanged (Kotlin kept the deletion and the
 * first transaction). The editor never saves such a rule.
 *
 * The due dates are the start date plus 1, 2, 3, … intervals in calendar units in the app zone (`incrementDate`), each
 * counted from the start: a monthly rule on Jan 31 09:00 is due Feb 29 09:00, Mar 31 09:00, Apr 30 09:00, …; a daily
 * one at 02:30 is due 03:30 on a spring-forward day and 02:30 again after it. NOTE: Kotlin stepped from the previous
 * due date (Jan 31 → Feb 29 → Mar 29 → … stuck on the 29th; 02:30 → 03:30 for good after a DST gap) and stepped
 * months / years in UTC (one-zone rule).
 */
import * as Crypto from 'expo-crypto';
import type { Instant } from '@js-joda/core';
import { appDb, type Db } from '@ivy/core/db/database';
import { incrementDate } from '@ivy/core/time/period';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { findByRecurringRuleId, writeTransaction } from '@ivy/features/transactions/logic/transactionRules';
import type { PlannedPaymentRule } from '../data/plannedPaymentRules';

const GENERATED_INSTANCES_LIMIT = 72;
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
    // delete all not happened transactions
    await transactions.deletedByRecurringRuleIdAndNoDateTime(rule.id, tx);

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

  const trns = await findByRecurringRuleId(rule.id, tx);
  let trnsToSkip = trns.length;

  let generatedTransactions = 0;

  let date = startDate;
  for (let step = 1; date.isBefore(endDate); step++) {
    if (generatedTransactions >= GENERATED_INSTANCES_LIMIT) break;

    if (trnsToSkip > 0) {
      // skip first N happened transactions
      trnsToSkip--;
    } else {
      // generate transaction
      await generateTransaction(rule, date, tx);
      generatedTransactions++;
    }

    const intervalN = required(rule.intervalN, 'intervalN');
    date = incrementDate(required(rule.intervalType, 'intervalType'), startDate, intervalN * step);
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
