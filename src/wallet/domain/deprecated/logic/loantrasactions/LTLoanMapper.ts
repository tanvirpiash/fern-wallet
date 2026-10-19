import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { isNullOrEmpty, nn } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { LoanEntity } from '@ivy/data/db/entity/LoanEntity';
import { LoanType } from '@ivy/data/model/LoanType';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toLegacyDomain as loanToLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanExt';
import { toLegacyDomain as loanRecordToLegacyDomain } from '@ivy/legacy/datamodel/temp/LoanRecordExt';
import { LoanTransactionsCore } from '@ivy/legacy/domain/deprecated/logic/loantrasactions/LoanTransactionsCore';
import type { CreateLoanData } from '../model/CreateLoanData';

export class LTLoanMapper {
  static readonly Tag = Context.Service<LTLoanMapper>('com.ivy.wallet.domain.deprecated.logic.loantrasactions.LTLoanMapper');
  static readonly layer: Layer.Layer<LTLoanMapper> = injectable(
    LTLoanMapper.Tag,
    () => [LoanTransactionsCore] as const,
    (ltCore) => new LTLoanMapper(ltCore),
  );

  constructor(private readonly ltCore: LoanTransactionsCore) {}

  createAssociatedLoanTransaction(data: CreateLoanData, loanId: UUID): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      yield* this.ltCore.updateAssociatedTransaction(
        data.createLoanTransaction, // createTransaction
        undefined, // loanRecordId
        loanId,
        data.amount,
        data.type, // loanType
        data.account?.id ?? null, // selectedAccountId
        data.name, // title
        undefined, // category
        undefined, // time
        false, // isLoanRecord
        undefined, // transaction
        LoanRecordType.DECREASE, // loanRecordType
      );
      // }
    });
  }

  editAssociatedLoanTransaction(
    loan: Loan,
    createLoanTransaction: boolean = false,
    transaction: Transaction | null,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      yield* this.ltCore.updateAssociatedTransaction(
        createLoanTransaction, // createTransaction
        undefined, // loanRecordId
        loan.id, // loanId
        loan.amount,
        loan.type, // loanType
        loan.accountId, // selectedAccountId
        loan.name, // title
        undefined, // category
        transaction?.dateTime ?? null, // time
        false, // isLoanRecord
        transaction,
        LoanRecordType.DECREASE, // loanRecordType
      );
      // }
    });
  }

  deleteAssociatedLoanTransactions(loanId: UUID): Effect.Effect<void> {
    return this.ltCore.deleteAssociatedTransactions(loanId);
  }

  recalculateLoanRecords(
    oldLoanAccountId: UUID | null,
    newLoanAccountId: UUID | null,
    loanId: UUID,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const accounts = (yield* this.ltCore.fetchAccounts()).map((it) => accountToLegacyDomain(it));
      // computationThread {
      yield* Effect.gen({ self: this }, function* () {
        if (
          oldLoanAccountId === newLoanAccountId ||
          (yield* this.fetchAssociatedCurrencyCode(oldLoanAccountId, accounts)) ===
            (yield* this.fetchAssociatedCurrencyCode(newLoanAccountId, accounts))
        ) {
          return; // return@computationThread
        }

        const newLoanRecords = yield* this.calculateLoanRecords(
          newLoanAccountId,
          loanId,
        );

        yield* this.ltCore.saveLoanRecords(newLoanRecords);
      });
      // }
    });
  }

  updateAssociatedLoan(
    transaction: Transaction | null,
    onBackgroundProcessingStart: () => Effect.Effect<void> = () => Effect.void,
    onBackgroundProcessingEnd: () => Effect.Effect<void> = () => Effect.void,
    accountsChanged: boolean = true,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      yield* Effect.gen({ self: this }, function* () {
        if (transaction?.loanId == null) return; // return@computationThread

        yield* onBackgroundProcessingStart();

        const loan: LoanEntity | null = yield* this.ltCore.fetchLoan(nn(transaction.loanId));
        if (loan == null) return; // return@computationThread

        if (accountsChanged) {
          const newLoanRecords: readonly LoanRecord[] = yield* this.calculateLoanRecords(
            transaction.accountId, // newAccountId
            nn(transaction.loanId), // loanId
          );
          yield* this.ltCore.saveLoanRecords(newLoanRecords);
        }

        const modifiedLoan: LoanEntity = {
          ...loan,
          amount: transaction.amount.toDouble(),
          name: isNullOrEmpty(transaction.title) ? loan.name : nn(transaction.title),
          type: transaction.type === TransactionType.INCOME ? LoanType.BORROW : LoanType.LEND,
          accountId: transaction.accountId,
        };

        yield* this.ltCore.saveLoan(loanToLegacyDomain(modifiedLoan));
      });
      // }
      yield* onBackgroundProcessingEnd();
    });
  }

  private calculateLoanRecords(
    newAccountId: UUID | null,
    loanId: UUID,
  ): Effect.Effect<LoanRecord[]> {
    return Effect.gen({ self: this }, function* () {
      // scopedIOThread { scope ->
      const loanRecords = yield* Effect.all(
        (yield* this.ltCore.fetchAllLoanRecords(loanId))
          .map((it) => loanRecordToLegacyDomain(it))
          .map((loanRecord) =>
            // scope.async {
            Effect.gen({ self: this }, function* () {
              const convertedAmount: number | null =
                yield* this.ltCore.computeConvertedAmount(
                  loanRecord.accountId, // oldLoanRecordAccountId
                  loanRecord.convertedAmount, // oldLonRecordConvertedAmount
                  loanRecord.amount, // oldLoanRecordAmount
                  loanRecord.accountId, // newLoanRecordAccountID
                  loanRecord.amount, // newLoanRecordAmount
                  newAccountId, // loanAccountId
                  (yield* this.ltCore.fetchAccounts()).map((it) => accountToLegacyDomain(it)), // accounts
                );
              return { ...loanRecord, convertedAmount: convertedAmount };
            }),
          ),
        { concurrency: 'unbounded' }, // .awaitAll()
      );
      return loanRecords;
      // }
    });
  }

  /** `private suspend fun UUID?.fetchAssociatedCurrencyCode(accountsList: List<Account>): String` */
  private fetchAssociatedCurrencyCode(self: UUID | null, accountsList: readonly Account[]): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      return this.ltCore.findAccount(accountsList, self)?.currency ?? (yield* this.ltCore.baseCurrency());
    });
  }
}
