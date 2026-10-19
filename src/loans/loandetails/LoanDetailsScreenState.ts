import type { Instant } from '@ivy/java/time';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { DisplayLoanRecord } from '@ivy/loans/loan/data/DisplayLoanRecord';
import type { LoanModalData } from '@ivy/wallet/ui/theme/modal/LoanModal';
import type { LoanRecordModalData } from '@ivy/wallet/ui/theme/modal/LoanRecordModal';

export interface LoanDetailsScreenState {
  readonly baseCurrency: string;
  readonly loan: Loan | null;
  readonly displayLoanRecords: ImmutableList<DisplayLoanRecord>;
  readonly loanTotalAmount: number;
  readonly amountPaid: number;
  readonly loanAmountPaid: number;
  readonly accounts: ImmutableList<Account>;
  readonly selectedLoanAccount: Account | null;
  readonly createLoanTransaction: boolean;
  readonly loanModalData: LoanModalData | null;
  readonly loanRecordModalData: LoanRecordModalData | null;
  readonly waitModalVisible: boolean;
  readonly isDeleteModalVisible: boolean;
  readonly dateTime: Instant;
}

export function LoanDetailsScreenState(p: LoanDetailsScreenState): LoanDetailsScreenState {
  return p;
}
