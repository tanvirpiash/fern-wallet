/**
 * Area-local form parts and helpers for the Fresh UI loan screens (Loans, LoanDetails) and their sheets.
 *
 * - `FieldLabel`, `IconNameRow`: the same shapes as the (private) helpers in `@ivy/fern/components/editSheets`.
 * - `DateTimeFields`, `AccountField`, `AmountField`, `ToggleRow`: tappable form fields that open a picker.
 * - `BlockingProgress`: a non-dismissible spinner overlay for long blocking actions.
 * - `useStickyModal`: keeps the last non-null modal data so a sheet can animate out with its content.
 * - `recordKind` / `initialRecordKind`: the transaction type a loan record stands for (Kotlin `LoanRecordItem`).
 */
import { useState, type ReactNode } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { LoanType } from '@ivy/data/model/LoanType';
import { timeServices } from '@ivy/fern/components';
import {
  FText,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  Spinner,
  Switch,
  Tappable,
  TextField,
  useFern,
  type FernIcon,
  type MoneyKind,
} from '@ivy/fern/ui';
import type { LocalDateTime } from '@ivy/java/time';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { R } from '@ivy/R';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';

// ---------------------------------------------------------------- modal data

/**
 * The last non-null value of `modal`. Sheets driven by `XModalData | null` keep rendering the last data while they
 * animate out (`visible = modal != null`), and key their form by `data.id` so a new opening starts fresh while
 * VM-side updates of the same modal (date/time picked) keep the user's edits.
 */
export function useStickyModal<T>(modal: T | null): T | null {
  const [last, setLast] = useState<T | null>(modal);
  // state adjusted during render (React's documented pattern for "derive from changed props")
  if (modal != null && modal !== last) setLast(modal);
  return modal ?? last;
}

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

export function FieldLabel({ children }: { children: string }): ReactNode {
  const { space } = useFern();
  return (
    <FText variant="label" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.s }}>
      {children}
    </FText>
  );
}

/** Icon tile (opens the icon picker) + name field. */
export function IconNameRow({
  icon,
  defaultIcon,
  color,
  name,
  onName,
  placeholder,
  autoFocus,
  onPickIcon,
}: {
  icon: string | null;
  defaultIcon: string;
  color: number;
  name: string;
  onName: (v: string) => void;
  placeholder: string;
  autoFocus: boolean;
  onPickIcon: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <Tappable
        onPress={onPickIcon}
        accessibilityLabel={stringResource(R.string.choose_icon)}
        style={{ borderRadius: radius.m }}
      >
        <ItemIcon iconName={icon ?? defaultIcon} color={color} />
        <View
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: colors.surfaceRaised,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={Icons.Edit} size={11} color="textMuted" />
        </View>
      </Tappable>
      <TextField
        value={name}
        onChangeText={onName}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoCapitalize="sentences"
        style={{ flex: 1 }}
      />
    </View>
  );
}

function FieldTile({
  icon,
  label,
  onPress,
  accessibilityLabel,
}: {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={{
        flex: 1,
        minHeight: 52,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: space.l,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s,
      }}
    >
      <Icon icon={icon} size={18} color="textMuted" />
      <FText variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </FText>
    </Tappable>
  );
}

/** Date + time of a loan / record. Each opens the native picker through the VM (`OnChangeDate` / `OnChangeTime`). */
export function DateTimeFields({
  dateTime,
  onSetDate,
  onSetTime,
}: {
  dateTime: LocalDateTime;
  onSetDate: () => void;
  onSetTime: () => void;
}): ReactNode {
  const { space } = useFern();
  const { formatter } = timeServices();
  const date = formatter.format(dateTime, TimeFormatter.Style.DateOnly({ includeWeekDay: true }));
  const time = formatter.format(dateTime.toLocalTime());
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      <FieldTile icon={Icons.Calendar} label={date} onPress={onSetDate} accessibilityLabel={`Date ${date}`} />
      <View style={{ flex: 0.7 }}>
        <FieldTile icon={Icons.Clock} label={time} onPress={onSetTime} accessibilityLabel={`Time ${time}`} />
      </View>
    </View>
  );
}

/** The selected account (or a "choose" prompt); opens the account picker. */
export function AccountField({ account, onPress }: { account: Account | null; onPress: () => void }): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={account != null ? `${stringResource(R.string.account)} ${account.name}` : 'Choose account'}
      style={{
        minHeight: 60,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: space.l,
        paddingVertical: space.s,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      {account != null ? (
        <>
          <ItemIcon iconName={account.icon ?? 'account'} color={account.color} size="s" />
          <View style={{ flex: 1 }}>
            <FText variant="bodyStrong" numberOfLines={1}>
              {account.name}
            </FText>
            {account.currency != null && (
              <FText variant="caption" color="textMuted">
                {account.currency}
              </FText>
            )}
          </View>
        </>
      ) : (
        <>
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: radius.s,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: colors.borderStrong,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={Icons.Wallet} size={16} color="textMuted" />
          </View>
          <FText variant="bodyStrong" color="textMuted" style={{ flex: 1 }}>
            Choose account
          </FText>
        </>
      )}
      <Icon icon={Icons.ChevronDown} size={18} color="textSubtle" />
    </Tappable>
  );
}

/** Big tappable amount (opens the `AmountSheet`). */
export function AmountField({
  amount,
  currency,
  label,
  onPress,
}: {
  amount: number;
  currency: string;
  label: string;
  onPress: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        borderRadius: radius.l,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: space.l,
        paddingVertical: space.l,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      <MoneyText amount={amount} currency={currency} size="L" style={{ flex: 1 }} />
      <Icon icon={Icons.Edit} size={18} color="textMuted" />
    </Tappable>
  );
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

// ---------------------------------------------------------------- blocking progress

/** Full-screen, non-dismissible "please wait" card (Kotlin `ProgressModal`). Blocking actions only. */
export function BlockingProgress({
  visible,
  title,
  message,
}: {
  visible: boolean;
  title: string;
  message: string;
}): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  if (!visible) return null;
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        // blocking: back does nothing while the work runs
      }}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: space.xxl },
        ]}
      >
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={title}
          style={{
            width: '100%',
            maxWidth: 360,
            backgroundColor: colors.surfaceRaised,
            borderRadius: radius.xl,
            padding: space.xxl,
            gap: space.l,
            alignItems: 'center',
            ...elevation.overlay,
          }}
        >
          <Spinner />
          <FText variant="h3" align="center">
            {title}
          </FText>
          <FText variant="body" color="textMuted" align="center">
            {message}
          </FText>
        </View>
      </View>
    </Modal>
  );
}
