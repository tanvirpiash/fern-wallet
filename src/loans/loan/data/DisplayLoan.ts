import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import type { Reorderable } from '@ivy/wallet/domain/data/Reorderable';

export interface DisplayLoan extends Reorderable {
  readonly loan: Loan;
  readonly loanTotalAmount: number;
  readonly amountPaid: number;
  readonly currencyCode: string | null;
  readonly formattedDisplayText: string;
  readonly percentPaid: number;
}

type DisplayLoanFields = Omit<DisplayLoan, keyof Reorderable>;

/**
 * NOTE(port): implements legacy `Reorderable`, so (PORTING.md §3) the factory attaches the overriding
 * `getItemOrderNum()` / `withNewOrderNum()` methods. They use `this`, so `{ ...displayLoan, … }` copies
 * keep working.
 */
export function DisplayLoan(
  p: Pick<DisplayLoanFields, 'loan' | 'loanTotalAmount' | 'amountPaid'> &
    Partial<Omit<DisplayLoanFields, 'loan' | 'loanTotalAmount' | 'amountPaid'>>,
): DisplayLoan {
  return {
    currencyCode: p.currencyCode !== undefined ? p.currencyCode : getDefaultFIATCurrency().currencyCode,
    formattedDisplayText: p.formattedDisplayText ?? '',
    percentPaid: p.percentPaid ?? 0.0,
    loan: p.loan,
    loanTotalAmount: p.loanTotalAmount,
    amountPaid: p.amountPaid,
    getItemOrderNum(this: DisplayLoan): number {
      return getItemOrderNum(this);
    },
    withNewOrderNum(this: DisplayLoan, newOrderNum: number): Reorderable {
      return withNewOrderNum(this, newOrderNum);
    },
  };
}

export function getItemOrderNum(self: DisplayLoan): number {
  return self.loan.orderNum;
}

export function withNewOrderNum(self: DisplayLoan, newOrderNum: number): Reorderable {
  const copy: DisplayLoan = {
    ...self,
    loan: {
      ...self.loan,
      orderNum: newOrderNum,
    },
  };
  return copy;
}
