import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';

export interface EditLoanRecordData {
  readonly newLoanRecord: LoanRecord;
  readonly originalLoanRecord: LoanRecord;
  readonly createLoanRecordTransaction: boolean;
  readonly reCalculateLoanAmount: boolean;
}

export function EditLoanRecordData(
  p: Omit<EditLoanRecordData, 'createLoanRecordTransaction' | 'reCalculateLoanAmount'> & {
    createLoanRecordTransaction?: boolean;
    reCalculateLoanAmount?: boolean;
  },
): EditLoanRecordData {
  return { createLoanRecordTransaction: false, reCalculateLoanAmount: false, ...p };
}
