/**
 * Area-local helpers for the Fresh UI loan screens (Loans, LoanDetails) and their sheets.
 *
 * - `loanTypeLabel`: "BORROWED" / "LENT" (Kotlin `Loan.humanReadableType()`).
 * - `recordKind` / `initialRecordKind`: the transaction type a loan record stands for (Kotlin `LoanRecordItem`).
 * - `notBlankTrimmed`: a form text trimmed, null when blank (Kotlin `NotBlankTrimmedString`).
 * - `ToggleRow`: a switch row (whole row toggles) for the loan form options.
 * Shared form fields (`FormLabel`, `IconNameField`, `AmountField`, `AccountField`, `DateTimeField`) and
 * `useStickyValue` live in `@ivy/fern/components`; the blocking overlay is `ProgressDialog` (`@ivy/fern/ui`).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@ivy/core/i18n';
import { FText, Icon, Switch, Tappable, useFern, type FernIcon, type MoneyKind } from '@ivy/fern/ui';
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

/** A switch row (whole row toggles) for form options. */
export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
}: {
  icon: FernIcon;
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={() => onChange(!value)}
      scale={false}
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: value }}
      style={{
        minHeight: 60,
        paddingHorizontal: space.l,
        paddingVertical: space.m,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: radius.s,
          backgroundColor: colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={icon} size={20} />
      </View>
      <View style={{ flex: 1, gap: space.xxs }}>
        <FText variant="bodyStrong">{title}</FText>
        {subtitle != null && (
          <FText variant="caption" color="textMuted">
            {subtitle}
          </FText>
        )}
      </View>
      <Switch value={value} onChange={onChange} label={title} />
    </Tappable>
  );
}
