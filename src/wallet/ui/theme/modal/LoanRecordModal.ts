// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import { UUID } from '@ivy/kotlin/UUID';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface LoanRecordModalData {
  readonly loanRecord: LoanRecord | null;
  readonly baseCurrency: string;
  readonly loanAccountCurrencyCode: string | null;
  readonly selectedAccount: LegacyAccount | null;
  readonly createLoanRecordTransaction: boolean;
  readonly isLoanInterest: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function LoanRecordModalData(
  p: Omit<
    LoanRecordModalData,
    'loanAccountCurrencyCode' | 'selectedAccount' | 'createLoanRecordTransaction' | 'isLoanInterest' | 'id'
  > & {
    loanAccountCurrencyCode?: string | null;
    selectedAccount?: LegacyAccount | null;
    createLoanRecordTransaction?: boolean;
    isLoanInterest?: boolean;
    id?: UUID;
  },
): LoanRecordModalData {
  return {
    loanRecord: p.loanRecord,
    baseCurrency: p.baseCurrency,
    loanAccountCurrencyCode: p.loanAccountCurrencyCode ?? null,
    selectedAccount: p.selectedAccount ?? null,
    createLoanRecordTransaction: p.createLoanRecordTransaction ?? false,
    isLoanInterest: p.isLoanInterest ?? false,
    id: p.id ?? UUID.randomUUID(),
  };
}
