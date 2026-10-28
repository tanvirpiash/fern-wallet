/**
 * Loan and loan record writes (Kotlin `LoanCreator`, `LoanRecordCreator` and the loan view models' save flows). Each
 * flow keeps the loan's / record's associated transaction in sync (`loanTransactions`, Kotlin
 * `LoanTransactionsLogic`). Departing from Kotlin, each flow runs in one database transaction (a loan never stays
 * without its transaction, or the other way round): an invalid edit writes nothing, and a failing write fails the
 * whole flow (Kotlin logged and swallowed it, so the writes before it stayed); the screens report it (`runAction`).
 * Removing a loan also removes its records (they stayed in the database and in every backup). Deleting an account first moves
 * its loans to another account (`moveLoansOfAccount`; Kotlin left them pointing at the deleted account).
 */
import * as Crypto from 'expo-crypto';
import { appDb, type Db, transaction } from '@fern/core/db/database';
import type { LocalDateTime, Instant } from '@js-joda/core';
import type { Account } from '@fern/features/accounts/data/accounts';
import { findAccount } from '@fern/features/accounts/logic/accounts';
import * as transactions from '@fern/features/transactions/data/transactions';
import { findLoanTransaction } from '@fern/features/transactions/logic/transactionRules';
import * as loans from '../data/loans';
import type { Loan, LoanType } from '../data/loans';
import * as loanRecords from '../data/loanRecords';
import type { LoanRecord, LoanRecordType } from '../data/loanRecords';
import * as loanSync from './loanTransactions';

/** What the loan sheet creates (Kotlin `CreateLoanData`; `color` is the ARGB int). */
export interface NewLoanData {
  readonly name: string;
  readonly amount: number;
  readonly type: LoanType;
  readonly color: number;
  readonly icon: string | null;
  readonly account: Account | null;
  readonly note: string | null;
  readonly createLoanTransaction: boolean;
  readonly dateTime: LocalDateTime;
}

/** What the record sheet creates (Kotlin `CreateLoanRecordData`). */
export interface NewLoanRecordData {
  readonly note: string | null;
  readonly amount: number;
  readonly dateTime: Instant;
  readonly interest: boolean;
  readonly account: Account | null;
  readonly createLoanRecordTransaction: boolean;
  readonly convertedAmount: number | null;
  readonly loanRecordType: LoanRecordType;
}

/** An edited record (Kotlin `EditLoanRecordData`). */
export interface LoanRecordEdit {
  readonly newLoanRecord: LoanRecord;
  readonly originalLoanRecord: LoanRecord;
  readonly createLoanRecordTransaction: boolean;
  readonly reCalculateLoanAmount: boolean;
}

const isBlank = (s: string): boolean => s.trim() === '';

/** Kotlin's checks before saving a loan: a name and a positive amount. */
const isValidLoan = (loan: Pick<Loan, 'name' | 'amount'>): boolean => !isBlank(loan.name) && loan.amount > 0;

/** Kotlin `Double?.nextOrderNum()` */
const nextOrderNum = (max: number | null): number => (max != null ? max + 1 : 0.0);

// ---------------------------------------------------------------- loans (LoanCreator)

/** Saves a new loan; its id, or null when the name is blank / the amount isn't positive. */
export async function createLoan(data: NewLoanData, db: Db = appDb): Promise<string | null> {
  if (!isValidLoan(data)) return null;
  const item: Loan = {
    name: data.name.trim(),
    amount: data.amount,
    type: data.type,
    color: data.color | 0, // `Color.toArgb()`
    icon: data.icon,
    note: data.note,
    orderNum: nextOrderNum(await loans.findMaxOrderNum(db)),
    isSynced: false,
    isDeleted: false,
    accountId: data.account?.id ?? null,
    dateTime: data.dateTime,
    id: Crypto.randomUUID(),
  };
  await loans.save(item, db);
  return item.id;
}

/** The loans in their new order (`orderNum` = index). */
export async function reorderLoans(newOrder: readonly Loan[]): Promise<void> {
  await loans.saveMany(newOrder.map((loan, index) => ({ ...loan, orderNum: index, isSynced: false })));
}

// ---------------------------------------------------------------- loan records (LoanRecordCreator)

/** Saves a new record; its id, or null when the amount isn't positive. */
export async function createLoanRecord(
  loanId: string,
  data: NewLoanRecordData,
  db: Db = appDb,
): Promise<string | null> {
  if (data.amount <= 0) return null;
  const item: LoanRecord = {
    loanId,
    note: data.note?.trim() ?? null,
    amount: data.amount,
    dateTime: data.dateTime,
    isSynced: false,
    isDeleted: false,
    interest: data.interest,
    accountId: data.account?.id ?? null,
    convertedAmount: data.convertedAmount,
    loanRecordType: data.loanRecordType,
    id: Crypto.randomUUID(),
  };
  await loanRecords.save(item, db);
  return item.id;
}

// ---------------------------------------------------------------- flows (LoanViewModel / LoanDetailsViewModel)

/** Loans: "Add loan" (+ its main transaction). */
export async function addLoan(data: NewLoanData): Promise<void> {
  await transaction(async (tx) => {
    const loanId = await createLoan(data, tx);
    if (loanId != null) await loanSync.createAssociatedLoanTransaction(data, loanId, tx);
  });
}

/**
 * Loan details: save the edited loan (nothing when it has no name or no positive amount). `current` is the loan as
 * loaded (its account before the edit).
 */
export async function editLoan(current: Loan | null, loan: Loan, createLoanTransaction: boolean): Promise<void> {
  if (!isValidLoan(loan)) return;
  await transaction(async (tx) => {
    if (current != null) await loanSync.recalculateLoanRecords(current.accountId, loan.accountId, loan.id, tx);
    await loanSync.editAssociatedLoanTransaction(loan, createLoanTransaction, tx);
    await loans.save({ ...loan, isSynced: false }, tx);
  });
}

/** Loan details: delete the loan, its records and its transactions. */
export async function removeLoan(loan: Loan): Promise<void> {
  await transaction(async (tx) => {
    await loanSync.deleteAssociatedLoanTransactions(loan.id, tx);
    await loanRecords.deleteAllByLoanId(loan.id, tx);
    await loans.deleteById(loan.id, tx);
  });
}

/** Loan details: "Add record" (amount converted to the loan's currency, + its transaction). */
export async function addLoanRecord(loan: Loan, data: NewLoanRecordData): Promise<void> {
  const modifiedData: NewLoanRecordData = {
    ...data,
    convertedAmount: await loanSync.convertedAmountForNewRecord(data, loan.accountId),
  };
  await transaction(async (tx) => {
    const loanRecordId = await createLoanRecord(loan.id, modifiedData, tx);
    if (loanRecordId != null) {
      await loanSync.createAssociatedLoanRecordTransaction(loan, loanRecordId, modifiedData, tx);
    }
  });
}

/** Loan details: save an edited record (nothing when its amount isn't positive). */
export async function editLoanRecord(loan: Loan, edit: LoanRecordEdit): Promise<void> {
  if (edit.newLoanRecord.amount <= 0) return;
  const convertedAmount = await loanSync.convertedAmountForEditedRecord(
    loan.accountId,
    edit.newLoanRecord,
    edit.originalLoanRecord,
    edit.reCalculateLoanAmount,
  );
  const modifiedLoanRecord: LoanRecord = { ...edit.newLoanRecord, convertedAmount };
  await transaction(async (tx) => {
    // Kotlin passes the record without the new converted amount here
    await loanSync.editAssociatedLoanRecordTransaction(loan, edit.newLoanRecord, edit.createLoanRecordTransaction, tx);
    await loanRecords.save({ ...modifiedLoanRecord, isSynced: false }, tx);
  });
}

/** Loan details: delete a record and its transaction. */
export async function removeLoanRecord(loanRecord: LoanRecord): Promise<void> {
  await transaction(async (tx) => {
    await loanRecords.deleteById(loanRecord.id, tx);
    await loanSync.deleteAssociatedLoanRecordTransaction(loanRecord.id, tx);
  });
}

// ---------------------------------------------------------------- deleting an account (user decision 2026-10-25)

/** Deleting an account that has loans needs another existing account to move them to (`moveLoansOfAccount`). */
export class AccountHasLoansError extends Error {
  constructor(accountId: string) {
    super(`Account ${accountId} has loans: pick another account to move them to`);
    this.name = 'AccountHasLoansError';
  }
}

/**
 * Before `fromAccountId` is deleted: its loans and the loan records on it move to `toAccountId`, like editing their
 * account does (`editLoan` / `editLoanRecord`): the loan's main transaction and the record's transaction move along
 * (and are kept in sync with the loan / record as those edits do), converted record amounts are recalculated for the
 * new currencies; the amounts themselves are not converted. Runs on `db` (the delete's transaction) or in its own.
 * Throws `AccountHasLoansError` when there is something to move and `toAccountId` isn't another existing account.
 */
export async function moveLoansOfAccount(
  fromAccountId: string,
  toAccountId: string | null,
  db: Db = appDb,
): Promise<void> {
  await db.transaction(async (tx) => {
    const loansOnAccount = await loans.findAllByAccountId(fromAccountId, tx);
    const recordsOnAccount = await loanRecords.findAllByAccountId(fromAccountId, tx);
    if (loansOnAccount.length === 0 && recordsOnAccount.length === 0) return;
    const target = toAccountId != null && toAccountId !== fromAccountId ? await findAccount(toAccountId, tx) : null;
    if (target == null) throw new AccountHasLoansError(fromAccountId);

    for (const loan of loansOnAccount) {
      const moved: Loan = { ...loan, accountId: target.id, isSynced: false };
      const hasMainTransaction = (await findLoanTransaction(loan.id, tx)) != null;
      await loanSync.recalculateLoanRecords(fromAccountId, target.id, loan.id, tx);
      await loanSync.editAssociatedLoanTransaction(moved, hasMainTransaction, tx);
      await loans.save(moved, tx);
    }
    for (const { id, loanId } of recordsOnAccount) {
      // read again: moving its loan may have recalculated its converted amount
      const record = (await loanRecords.findById(id, tx))!;
      const loan = (await loans.findById(loanId, tx))!;
      const moved: LoanRecord = { ...record, accountId: target.id, isSynced: false };
      const hasTransaction = (await transactions.findLoanRecordTransaction(id, tx)) != null;
      const convertedAmount = await loanSync.convertedAmountForEditedRecord(loan.accountId, moved, record, false, tx);
      await loanSync.editAssociatedLoanRecordTransaction(loan, moved, hasTransaction, tx);
      await loanRecords.save({ ...moved, convertedAmount }, tx);
    }
  });
}
