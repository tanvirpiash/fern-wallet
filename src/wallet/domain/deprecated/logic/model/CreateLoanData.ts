import type { Color } from '@ivy/compose/ui/graphics';
import type { LoanType } from '@ivy/data/model/LoanType';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { LocalDateTime } from '@ivy/java/time';

export interface CreateLoanData {
  readonly name: string;
  readonly amount: number;
  readonly type: LoanType;
  readonly color: Color;
  readonly icon: string | null;
  readonly account: Account | null;
  readonly note: string | null;
  readonly createLoanTransaction: boolean;
  readonly dateTime: LocalDateTime;
}

export function CreateLoanData(
  p: Omit<CreateLoanData, 'account' | 'createLoanTransaction'> & {
    account?: Account | null;
    createLoanTransaction?: boolean;
  },
): CreateLoanData {
  return { account: null, createLoanTransaction: false, ...p };
}
