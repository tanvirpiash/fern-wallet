import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { LTLoanMapper } from './LTLoanMapper';
import { LTLoanRecordMapper } from './LTLoanRecordMapper';

/**
 * `data class LoanTransactionsLogic @Inject constructor(...)`
 * NOTE(port): an injected data class — kept as a `class` (so it can be a Hilt binding with methods); the
 * member function is also exported as `updateAssociatedLoanData(self, …)` per the data-class rule.
 */
export class LoanTransactionsLogic {
  static readonly Tag = Context.Service<LoanTransactionsLogic>(
    'com.ivy.wallet.domain.deprecated.logic.loantrasactions.LoanTransactionsLogic',
  );
  static readonly layer: Layer.Layer<LoanTransactionsLogic> = injectable(
    LoanTransactionsLogic.Tag,
    () => [LTLoanMapper, LTLoanRecordMapper] as const,
    (Loan, LoanRecord) => new LoanTransactionsLogic(Loan, LoanRecord),
  );

  constructor(
    readonly Loan: LTLoanMapper,
    readonly LoanRecord: LTLoanRecordMapper,
  ) {}

  updateAssociatedLoanData(
    transaction: Transaction | null,
    onBackgroundProcessingStart: () => Effect.Effect<void> = () => Effect.void,
    onBackgroundProcessingEnd: () => Effect.Effect<void> = () => Effect.void,
    accountsChanged: boolean = true,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      if (transaction == null) {
        return; // return@computationThread
      }

      if (transaction.loanId != null && transaction.loanRecordId == null) {
        yield* this.Loan.updateAssociatedLoan(
          transaction,
          onBackgroundProcessingStart,
          onBackgroundProcessingEnd,
          accountsChanged,
        );
      } else if (transaction.loanId != null && transaction.loanRecordId != null) {
        yield* this.LoanRecord.updateAssociatedLoanRecord(
          transaction,
          onBackgroundProcessingStart,
          onBackgroundProcessingEnd,
        );
      }
      // }
    });
  }
}

/** Data-class member `LoanTransactionsLogic.updateAssociatedLoanData` as a function (see class note). */
export function updateAssociatedLoanData(
  self: LoanTransactionsLogic,
  transaction: Transaction | null,
  onBackgroundProcessingStart: () => Effect.Effect<void> = () => Effect.void,
  onBackgroundProcessingEnd: () => Effect.Effect<void> = () => Effect.void,
  accountsChanged: boolean = true,
): Effect.Effect<void> {
  return self.updateAssociatedLoanData(
    transaction,
    onBackgroundProcessingStart,
    onBackgroundProcessingEnd,
    accountsChanged,
  );
}
