import type { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Instant } from '@ivy/java/time';

export interface CreateLoanRecordData {
  readonly note: string | null;
  readonly amount: number;
  readonly dateTime: Instant;
  readonly interest: boolean;
  readonly account: Account | null;
  readonly createLoanRecordTransaction: boolean;
  readonly convertedAmount: number | null;
  readonly loanRecordType: LoanRecordType;
}

export function CreateLoanRecordData(
  p: Omit<CreateLoanRecordData, 'interest' | 'account' | 'createLoanRecordTransaction' | 'convertedAmount'> & {
    interest?: boolean;
    account?: Account | null;
    createLoanRecordTransaction?: boolean;
    convertedAmount?: number | null;
  },
): CreateLoanRecordData {
  return { interest: false, account: null, createLoanRecordTransaction: false, convertedAmount: null, ...p };
}
