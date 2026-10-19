/** @Immutable */
export interface EditTransactionDisplayLoan {
  readonly isLoan: boolean;
  readonly isLoanRecord: boolean;
  readonly loanCaption: string | null;
  readonly loanWarningDescription: string;
}

export function EditTransactionDisplayLoan(p: Partial<EditTransactionDisplayLoan> = {}): EditTransactionDisplayLoan {
  return {
    isLoan: false,
    isLoanRecord: false,
    loanCaption: null,
    loanWarningDescription: '',
    ...p,
  };
}
