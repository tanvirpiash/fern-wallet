/**
 * Area-local helpers for the Fresh UI loan screens (Loans, LoanDetails) and their sheets.
 *
 * - `loanTypeLabel`: "BORROWED" / "LENT" (Kotlin `Loan.humanReadableType()`).
 * - `recordKind` / `initialRecordKind`: the transaction type a loan record stands for (Kotlin `LoanRecordItem`).
 * - `notBlankTrimmed`: a form text trimmed, null when blank (Kotlin `NotBlankTrimmedString`).
 * Shared form fields (`FormLabel`, `IconNameField`, `AmountField`, `AccountField`, `DateTimeField`) and
 * `useStickyValue` live in `@fern/fern/components`; the blocking overlay is `ProgressDialog` (`@fern/fern/ui`).
 */
import { t } from '@fern/core/i18n';
import type { MoneyKind } from '@fern/fern/ui';
import { LoanType, type Loan } from '../data/loans';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';

// ---------------------------------------------------------------- loan type / record kinds

/** Kotlin `Loan.humanReadableType()` */
export function loanTypeLabel(loan: Loan): string {
  return loan.type === LoanType.BORROW ? t('borrowed_uppercase') : t('lent_uppercase');
}

/** Kotlin `LoanRecordItem`: LEND increase → expense, decrease → income; BORROW the other way round. */
export function recordKind(loan: Loan, record: LoanRecord): MoneyKind {
  const increase = record.loanRecordType === LoanRecordType.INCREASE;
  if (loan.type === LoanType.LEND) return increase ? 'expense' : 'income';
  return increase ? 'income' : 'expense';
}

/** Kotlin `InitialRecordItem`: a lent loan starts as money out, a borrowed one as money in. */
export function initialRecordKind(loan: Loan): MoneyKind {
  return loan.type === LoanType.LEND ? 'expense' : 'income';
}

// ---------------------------------------------------------------- form parts

/** The text trimmed; null when blank. */
export function notBlankTrimmed(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === '' ? null : trimmed;
}
