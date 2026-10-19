import type { Instant } from '@ivy/java/time';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { LoanModalData } from '@ivy/wallet/ui/theme/modal/LoanModal';
import type { DisplayLoan } from './data/DisplayLoan';
import type { LoanTab } from './LoanTab';

export interface LoanScreenState {
  readonly baseCurrency: string;
  readonly completedLoans: ImmutableList<DisplayLoan>;
  readonly pendingLoans: ImmutableList<DisplayLoan>;
  readonly accounts: ImmutableList<Account>;
  readonly selectedAccount: Account | null;
  readonly loanModalData: LoanModalData | null;
  readonly reorderModalVisible: boolean;
  readonly totalOweAmount: string;
  readonly totalOwedAmount: string;
  readonly paidOffLoanVisibility: boolean;
  readonly dateTime: Instant;
  readonly selectedTab: LoanTab;
}

export function LoanScreenState(p: LoanScreenState): LoanScreenState {
  return p;
}
