/**
 * The loan screens' calls into not-yet-migrated shared code (`runLegacy`): the loan ↔ transaction sync
 * (`LoanTransactionsLogic`, also used by EditTransaction), account creation (`AccountCreator`), the loan's associated
 * transaction as the legacy model, and the app's date/time picker dialogs. Goes away with the domain pass.
 */
import * as Effect from 'effect/Effect';
import type { Instant, LocalDate, LocalTime } from '@js-joda/core';
import { runLegacy } from '@ivy/core/legacy';
import { Color } from '@ivy/compose/ui/graphics';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { appRuntime } from '@ivy/di/AppRuntime';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateLoanData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanData';
import type { Loan } from '../data/loans';
import type { LoanRecord } from '../data/loanRecords';
import type { NewLoanData, NewLoanRecordData } from './loanWrites';

const loanTransactions = <A>(f: (logic: LoanTransactionsLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(
    Effect.gen(function* () {
      return yield* f(yield* LoanTransactionsLogic.Tag);
    }),
  );

// ---------------------------------------------------------------- loan transactions

/** The loan's own ("main") transaction, if "create main transaction" is on. */
export function createAssociatedLoanTransaction(data: NewLoanData, loanId: string): Promise<void> {
  const legacyData = CreateLoanData({ ...data, color: Color(data.color) });
  return loanTransactions((it) => it.Loan.createAssociatedLoanTransaction(legacyData, loanId));
}

/** Creates, updates or deletes the loan's main transaction (`createLoanTransaction`) after an edit. */
export function editAssociatedLoanTransaction(loan: Loan, createLoanTransaction: boolean): Promise<void> {
  return runLegacy(
    Effect.gen(function* () {
      const repository = yield* TransactionRepository.Tag;
      const mapper = yield* TransactionMapper.Tag;
      const logic = yield* LoanTransactionsLogic.Tag;
      const associated = yield* repository.findLoanTransaction(loan.id);
      const transaction = associated != null ? toLegacy(associated, mapper) : null;
      yield* logic.Loan.editAssociatedLoanTransaction(loan, createLoanTransaction, transaction);
    }),
  );
}

export function deleteAssociatedLoanTransactions(loanId: string): Promise<void> {
  return loanTransactions((it) => it.Loan.deleteAssociatedLoanTransactions(loanId));
}

/** Re-converts the records' amounts when the loan moves to an account in another currency. */
export function recalculateLoanRecords(
  oldLoanAccountId: string | null,
  newLoanAccountId: string | null,
  loanId: string,
): Promise<void> {
  return loanTransactions((it) => it.Loan.recalculateLoanRecords(oldLoanAccountId, newLoanAccountId, loanId));
}

// ---------------------------------------------------------------- loan record transactions

/** The new record's amount in the loan account's currency (null when the currencies match). */
export function convertedAmountForNewRecord(
  data: NewLoanRecordData,
  loanAccountId: string | null,
): Promise<number | null> {
  return loanTransactions((it) => it.LoanRecord.calculateConvertedAmount(data, loanAccountId));
}

/** The edited record's amount in the loan account's currency. */
export function convertedAmountForEditedRecord(
  loanAccountId: string | null,
  newLoanRecord: LoanRecord,
  oldLoanRecord: LoanRecord,
  reCalculateLoanAmount: boolean,
): Promise<number | null> {
  return loanTransactions((it) =>
    it.LoanRecord.calculateConvertedAmount(loanAccountId, newLoanRecord, oldLoanRecord, reCalculateLoanAmount),
  );
}

export function createAssociatedLoanRecordTransaction(
  loan: Loan,
  loanRecordId: string,
  data: NewLoanRecordData,
): Promise<void> {
  return loanTransactions((it) => it.LoanRecord.createAssociatedLoanRecordTransaction(loan, loanRecordId, data));
}

export function editAssociatedLoanRecordTransaction(
  loan: Loan,
  loanRecord: LoanRecord,
  createLoanRecordTransaction: boolean,
): Promise<void> {
  return loanTransactions((it) =>
    it.LoanRecord.editAssociatedLoanRecordTransaction(loan, loanRecord, createLoanRecordTransaction),
  );
}

export function deleteAssociatedLoanRecordTransaction(loanRecordId: string): Promise<void> {
  return loanTransactions((it) => it.LoanRecord.deleteAssociatedLoanRecordTransaction(loanRecordId));
}

// ---------------------------------------------------------------- accounts

export function createAccount(data: CreateAccountData): Promise<void> {
  return runLegacy(
    Effect.gen(function* () {
      const accountCreator = yield* AccountCreator.Tag;
      yield* accountCreator.createAccount(data, () => Effect.void);
    }),
  );
}

// ---------------------------------------------------------------- date / time pickers

function dateTimePicker(): DateTimePicker {
  return appRuntime().runSync(
    Effect.gen(function* () {
      return yield* DateTimePicker.Tag;
    }),
  );
}

export function pickDate(initialDate: Instant | null, onDatePick: (date: LocalDate) => void): void {
  dateTimePicker().pickDate(initialDate, onDatePick);
}

export function pickTime(initialTime: LocalTime | null, onTimePick: (time: LocalTime) => void): void {
  dateTimePicker().pickTime(initialTime, onTimePick);
}
