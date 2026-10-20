import { LoanType } from '@ivy/features/loans/data/loans';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { t } from '@ivy/core/i18n';

export function humanReadableType(self: Loan): string {
  if (self.type === LoanType.BORROW) {
    return t('borrowed_uppercase');
  } else {
    return t('lent_uppercase');
  }
}
