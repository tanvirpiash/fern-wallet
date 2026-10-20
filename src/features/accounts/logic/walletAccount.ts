/**
 * Per-account logic of the old `WalletAccountLogic`: the account balance, the "Adjust balance" transaction that moves
 * it to a new value, and the account's upcoming / overdue planned payments of a period.
 */
import * as Crypto from 'expo-crypto';
import { ZoneOffset, type Instant } from '@js-joda/core';
import { runLegacy } from '@ivy/core/legacy';
import { currencyCode } from '@ivy/core/money/currency';
import { nowInstant, todayUtc } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { iconAsset, notBlankTrimmed } from '@ivy/core/values';
import { toDomainAccount } from '@ivy/data/repository/tableModels';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import {
  findDueBetweenByAccount,
  TransactionType,
  writeTransaction,
  type Transaction,
} from '@ivy/features/transactions/logic/transactionRules';
import { from, overdueTo, to, upcomingFrom } from '@ivy/legacy/data/model/FromToTimeRange';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import type { Account, ValidAccount } from './accounts';

/**
 * Kotlin legacy `Account.toDomainAccount(currencyRepository)`: like `toValidAccount`, but stricter about the
 * currency — a set currency that isn't a valid code fails the mapping (no base-currency fallback); only a missing one
 * becomes the base currency. Deleted rows aren't rejected. Null = `Either.Left`.
 */
export async function toDomainAccountStrict(account: Account): Promise<ValidAccount | null> {
  const name = notBlankTrimmed(account.name);
  if (name == null) return null;
  let currency: string | null;
  if (account.currency != null) {
    currency = currencyCode(account.currency);
    if (currency == null) return null;
  } else {
    currency = await getBaseCurrency();
  }
  return { ...account, name, currency, icon: iconAsset(account.icon) };
}

/**
 * Kotlin `calculateAccountBalance(account)`: the account's balance now (all time); 0 when the account doesn't map
 * (blank name, invalid currency).
 */
export async function calculateAccountBalance(account: Account): Promise<number> {
  const valid = await toDomainAccountStrict(account);
  if (valid == null) return 0.0;
  // TODO(D2b): switch to the plain balance function (Kotlin went through `AccountDataAct`, whose balance is this Act's)
  const output = await runLegacy(
    CalcAccBalanceAct.Tag.use((act) => act.invoke(CalcAccBalanceAct.Input({ account: toDomainAccount(valid) }))),
  );
  return output.balance.toDouble();
}

/**
 * Kotlin `adjustBalance(account, actualBalance, newBalance)`: adds an income (balance too low) or an expense (too
 * high) of the difference, titled "Adjust balance", dated now. `actualBalance` null = the account's balance now.
 */
export async function adjustBalance(
  account: Account,
  actualBalance: number | null,
  newBalance: number,
  adjustTransactionTitle: string = 'Adjust balance',
): Promise<void> {
  const ab = actualBalance ?? (await calculateAccountBalance(account));
  const diff = ab - newBalance;

  if (diff < 0) {
    // add income
    await writeTransaction(adjustment(TransactionType.INCOME, account.id, Math.abs(diff), adjustTransactionTitle));
  } else if (diff > 0) {
    // add expense
    await writeTransaction(adjustment(TransactionType.EXPENSE, account.id, Math.abs(diff), adjustTransactionTitle));
  }
}

function adjustment(type: TransactionType, accountId: string, amount: number, title: string): Transaction {
  return {
    accountId,
    type,
    amount,
    toAccountId: null,
    toAmount: amount,
    title,
    description: null,
    dateTime: nowInstant(),
    categoryId: null,
    dueDate: null,
    recurringRuleId: null,
    paidForDateTime: null,
    attachmentUrl: null,
    loanId: null,
    loanRecordId: null,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
}

// ---------------------------------------------------------------- upcoming / overdue

/** Planned payments of a section and their income / expense totals (account currency). */
export interface DueTransactions {
  readonly trns: readonly Transaction[];
  readonly income: number;
  readonly expenses: number;
}

/** Kotlin `filterUpcoming` / `filterOverdue` threshold: today 00:00 UTC. */
function todayStartOfDayUtc(): Instant {
  return todayUtc().atStartOfDay().atZone(ZoneOffset.UTC).toInstant();
}

function totals(trns: readonly Transaction[]): DueTransactions {
  let income = 0;
  let expenses = 0;
  for (const it of trns) {
    if (it.type === TransactionType.INCOME) income += it.amount;
    else if (it.type === TransactionType.EXPENSE) expenses += it.amount;
  }
  return { trns, income, expenses };
}

/**
 * Kotlin `upcoming(account, range)` + `calculateUpcomingIncome` / `calculateUpcomingExpenses`: the account's planned
 * payments due from now (or the range start) to the range end, after today.
 */
export async function accountUpcoming(accountId: string, range: FromToTimeRange): Promise<DueTransactions> {
  const rows = await findDueBetweenByAccount(upcomingFrom(range), to(range), accountId);
  const threshold = todayStartOfDayUtc();
  // make sure that it's in the future
  return totals(rows.filter((it) => it.dateTime == null && it.dueDate != null && it.dueDate.isAfter(threshold)));
}

/**
 * Kotlin `overdue(account, range)` + `calculateOverdueIncome` / `calculateOverdueExpenses`: the account's planned
 * payments due from the range start to now (or the range end), before today.
 */
export async function accountOverdue(accountId: string, range: FromToTimeRange): Promise<DueTransactions> {
  const rows = await findDueBetweenByAccount(from(range), overdueTo(range), accountId);
  const threshold = todayStartOfDayUtc();
  // make sure that it's in the past
  return totals(rows.filter((it) => it.dateTime == null && it.dueDate != null && it.dueDate.isBefore(threshold)));
}
