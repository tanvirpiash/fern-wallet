import type { Account } from '@ivy/legacy/datamodel/Account';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';

export interface DisplayLoanRecord {
  readonly loanRecord: LoanRecord;
  readonly account: Account | null;
  readonly loanRecordCurrencyCode: string;
  readonly loanCurrencyCode: string;
  readonly loanRecordTransaction: boolean;
}

export function DisplayLoanRecord(
  p: Pick<DisplayLoanRecord, 'loanRecord'> & Partial<Omit<DisplayLoanRecord, 'loanRecord'>>,
): DisplayLoanRecord {
  return {
    account: null,
    loanRecordCurrencyCode: '',
    loanCurrencyCode: '',
    loanRecordTransaction: false,
    ...p,
  };
}
