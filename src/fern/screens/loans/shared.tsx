/**
 * Area-local helpers for the Fresh UI loan screens (Loans, LoanDetails) and their sheets.
 *
 * - `recordKind` / `initialRecordKind`: the transaction type a loan record stands for (Kotlin `LoanRecordItem`).
 * - `ToggleRow`: a switch row (whole row toggles) for the loan form options.
 * Shared form fields (`FormLabel`, `IconNameField`, `AmountField`, `AccountField`, `DateTimeField`) and
 * `useStickyValue` live in `@ivy/fern/components`; the blocking overlay is `ProgressDialog` (`@ivy/fern/ui`).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { LoanType } from '@ivy/data/model/LoanType';
import { FText, Icon, Switch, Tappable, useFern, type FernIcon, type MoneyKind } from '@ivy/fern/ui';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';

// ---------------------------------------------------------------- loan record kinds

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
      <View style={{ flex: 1, gap: 2 }}>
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
