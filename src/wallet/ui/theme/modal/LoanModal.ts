// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import { UUID } from '@ivy/kotlin/UUID';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface LoanModalData {
  readonly loan: Loan | null;
  readonly baseCurrency: string;
  readonly selectedAccount: LegacyAccount | null;
  readonly autoFocusKeyboard: boolean;
  readonly autoOpenAmountModal: boolean;
  readonly createLoanTransaction: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function LoanModalData(
  p: Omit<
    LoanModalData,
    'selectedAccount' | 'autoFocusKeyboard' | 'autoOpenAmountModal' | 'createLoanTransaction' | 'id'
  > & {
    selectedAccount?: LegacyAccount | null;
    autoFocusKeyboard?: boolean;
    autoOpenAmountModal?: boolean;
    createLoanTransaction?: boolean;
    id?: UUID;
  },
): LoanModalData {
  return {
    loan: p.loan,
    baseCurrency: p.baseCurrency,
    selectedAccount: p.selectedAccount ?? null,
    autoFocusKeyboard: p.autoFocusKeyboard ?? true,
    autoOpenAmountModal: p.autoOpenAmountModal ?? false,
    createLoanTransaction: p.createLoanTransaction ?? false,
    id: p.id ?? UUID.randomUUID(),
  };
}
