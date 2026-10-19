import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { nn } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { LoanRecordEntity } from '@ivy/data/db/entity/LoanRecordEntity';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toLegacyDomain as loanRecordToLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanRecordExt';
import { LoanTransactionsCore } from '@ivy/legacy/domain/deprecated/logic/loantrasactions/LoanTransactionsCore';
import type { CreateLoanRecordData } from '../model/CreateLoanRecordData';

export class LTLoanRecordMapper {
  static readonly Tag = Context.Service<LTLoanRecordMapper>(
    'com.ivy.wallet.domain.deprecated.logic.loantrasactions.LTLoanRecordMapper',
  );
  static readonly layer: Layer.Layer<LTLoanRecordMapper> = injectable(
    LTLoanRecordMapper.Tag,
    () => [LoanTransactionsCore] as const,
    (ltCore) => new LTLoanRecordMapper(ltCore),
  );

  constructor(private readonly ltCore: LoanTransactionsCore) {}

  editAssociatedLoanRecordTransaction(
    loan: Loan,
    loanRecord: LoanRecord,
    createLoanRecordTransaction: boolean,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      const transaction = yield* this.ltCore.fetchLoanRecordTransaction(loanRecord.id);
      yield* this.ltCore.updateAssociatedTransaction(
        createLoanRecordTransaction, // createTransaction
        loanRecord.id, // loanRecordId
        loan.id, // loanId
        loanRecord.amount, // amount
        loan.type, // loanType
        loanRecord.accountId, // selectedAccountId
        loanRecord.note, // title
        undefined, // category
        loanRecord.dateTime, // time
        true, // isLoanRecord
        transaction,
        loanRecord.loanRecordType, // loanRecordType
      );
      // }
    });
  }

  createAssociatedLoanRecordTransaction(
    loan: Loan,
    loanRecordId: UUID,
    data: CreateLoanRecordData,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      yield* this.ltCore.updateAssociatedTransaction(
        data.createLoanRecordTransaction, // createTransaction
        loanRecordId,
        loan.id, // loanId
        data.amount, // amount
        loan.type, // loanType
        data.account?.id ?? null, // selectedAccountId
        data.note, // title
        undefined, // category
        data.dateTime, // time
        true, // isLoanRecord
        undefined, // transaction
        data.loanRecordType, // loanRecordType
      );
      // }
    });
  }

  deleteAssociatedLoanRecordTransaction(loanRecordId: UUID): Effect.Effect<void> {
    return this.ltCore.deleteAssociatedTransactions(undefined, loanRecordId);
  }

  updateAssociatedLoanRecord(
    transaction: Transaction | null,
    onBackgroundProcessingStart: () => Effect.Effect<void> = () => Effect.void,
    onBackgroundProcessingEnd: () => Effect.Effect<void> = () => Effect.void,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (transaction?.loanId == null) return;
      if (transaction.loanRecordId == null) return;
      // computationThread {
      yield* Effect.gen({ self: this }, function* () {
        yield* onBackgroundProcessingStart();

        const loanRecord: LoanRecordEntity | null = yield* this.ltCore.fetchLoanRecord(nn(transaction.loanRecordId));
        if (loanRecord == null) return; // return@computationThread
        const loan = yield* this.ltCore.fetchLoan(nn(transaction.loanId));
        if (loan == null) return; // return@computationThread

        const convertedAmount = yield* this.ltCore.computeConvertedAmount(
          loanRecord.accountId, // oldLoanRecordAccountId
          loanRecord.convertedAmount, // oldLonRecordConvertedAmount
          loanRecord.amount, // oldLoanRecordAmount
          transaction.accountId, // newLoanRecordAccountID
          transaction.amount.toDouble(), // newLoanRecordAmount
          loan.accountId, // loanAccountId
          (yield* this.ltCore.fetchAccounts()).map((it) => accountToLegacyDomain(it)), // accounts
        );

        const modifiedLoanRecord: LoanRecordEntity = {
          ...loanRecord,
          amount: transaction.amount.toDouble(),
          note: transaction.title,
          dateTime: transaction.dateTime ?? loanRecord.dateTime,
          accountId: transaction.accountId,
          convertedAmount: convertedAmount,
        };
        yield* this.ltCore.saveLoanRecords(loanRecordToLegacyDomain(modifiedLoanRecord));
      });
      // }
      yield* onBackgroundProcessingEnd();
    });
  }

  /**
   * Kotlin overloads, dispatched at runtime:
   *  - `calculateConvertedAmount(loanAccountId, newLoanRecord, oldLoanRecord, reCalculateLoanAmount = false)`
   *  - `calculateConvertedAmount(data: CreateLoanRecordData, loanAccountId)`
   */
  calculateConvertedAmount(
    loanAccountId: UUID | null,
    newLoanRecord: LoanRecord,
    oldLoanRecord: LoanRecord,
    reCalculateLoanAmount?: boolean,
  ): Effect.Effect<number | null>;
  calculateConvertedAmount(
    data: CreateLoanRecordData,
    loanAccountId: UUID | null,
  ): Effect.Effect<number | null>;
  calculateConvertedAmount(
    a: UUID | null | CreateLoanRecordData,
    b: LoanRecord | UUID | null,
    c?: LoanRecord,
    d: boolean = false,
  ): Effect.Effect<number | null> {
    return Effect.gen({ self: this }, function* () {
      if (a != null && typeof a === 'object') {
        const data = a;
        const loanAccountId = b as UUID | null;
        return yield* this.ltCore.computeConvertedAmount(
          null, // oldLoanRecordAccountId
          null, // oldLonRecordConvertedAmount
          0.0, // oldLoanRecordAmount
          data.account?.id ?? null, // newLoanRecordAccountID
          data.amount, // newLoanRecordAmount
          loanAccountId,
          (yield* this.ltCore.fetchAccounts()).map((it) => accountToLegacyDomain(it)), // accounts
        );
      }
      const loanAccountId = a;
      const newLoanRecord = b as LoanRecord;
      const oldLoanRecord = nn(c);
      const reCalculateLoanAmount = d;
      return yield* this.ltCore.computeConvertedAmount(
        oldLoanRecord.accountId, // oldLoanRecordAccountId
        oldLoanRecord.convertedAmount, // oldLonRecordConvertedAmount
        oldLoanRecord.amount, // oldLoanRecordAmount
        newLoanRecord.accountId, // newLoanRecordAccountID
        newLoanRecord.amount, // newLoanRecordAmount
        loanAccountId,
        (yield* this.ltCore.fetchAccounts()).map((it) => accountToLegacyDomain(it)), // accounts
        reCalculateLoanAmount,
      );
    });
  }
}
