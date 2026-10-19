import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { LoanType } from '@ivy/data/model/LoanType';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { R } from '@ivy/R';

export function humanReadableType(self: Loan): string {
  if (self.type === LoanType.BORROW) {
    return stringRes(R.string.borrowed_uppercase);
  } else {
    return stringRes(R.string.lent_uppercase);
  }
}
