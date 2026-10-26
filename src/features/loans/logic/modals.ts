/**
 * What the loan sheets open with (Kotlin `LoanModalData` / `LoanRecordModalData`). `null` = sheet closed; a new `id`
 * per opening resets the sheet's form.
 */
import * as Crypto from 'expo-crypto';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Loan } from '../data/loans';
import type { LoanRecord } from '../data/loanRecords';

export interface LoanModalData {
  /** null = create */
  readonly loan: Loan | null;
  readonly baseCurrency: string;
  readonly selectedAccount: Account | null;
  readonly autoFocusKeyboard: boolean;
  readonly autoOpenAmountModal: boolean;
  readonly createLoanTransaction: boolean;
  readonly id: string;
}

export function LoanModalData(
  p: Pick<LoanModalData, 'loan' | 'baseCurrency'> & Partial<Omit<LoanModalData, 'loan' | 'baseCurrency'>>,
): LoanModalData {
  return {
    selectedAccount: null,
    autoFocusKeyboard: true,
    autoOpenAmountModal: false,
    createLoanTransaction: false,
    id: Crypto.randomUUID(),
    ...p,
  };
}

export interface LoanRecordModalData {
  /** null = create */
  readonly loanRecord: LoanRecord | null;
  readonly baseCurrency: string;
  readonly loanAccountCurrencyCode: string | null;
  readonly selectedAccount: Account | null;
  readonly createLoanRecordTransaction: boolean;
  readonly isLoanInterest: boolean;
  readonly id: string;
}

export function LoanRecordModalData(
  p: Pick<LoanRecordModalData, 'loanRecord' | 'baseCurrency'> &
    Partial<Omit<LoanRecordModalData, 'loanRecord' | 'baseCurrency'>>,
): LoanRecordModalData {
  return {
    loanAccountCurrencyCode: null,
    selectedAccount: null,
    createLoanRecordTransaction: false,
    isLoanInterest: false,
    id: Crypto.randomUUID(),
    ...p,
  };
}
