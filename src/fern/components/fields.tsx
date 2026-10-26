/**
 * Form fields shared by the edit sheets (accounts, categories, loans, loan records):
 * - `FormLabel`: the muted label above a form section.
 * - `IconNameField`: icon tile (opens the icon picker) + name field.
 * - `AmountField`: a big tappable amount that opens an `AmountSheet`.
 * - `AccountField`: the selected account (or a "choose" prompt) that opens an `AccountPicker`.
 * - `DateTimeField`: date + time tiles; the screen opens the native pickers (often through its VM).
 *
 *   <FormLabel>{t('associated_account')}</FormLabel>
 *   <AccountField account={selected} onPress={() => setPickerOpen(true)} />
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  fieldHeight,
  FText,
  Icon,
  Icons,
  IconTile,
  ItemIcon,
  MoneyText,
  Tappable,
  TextField,
  tileRadius,
  useFern,
  type FernIcon,
} from '@fern/fern/ui';
import type { LocalDateTime } from '@js-joda/core';
import type { Account } from '@fern/features/accounts/data/accounts';
import { t } from '@fern/core/i18n';
import { formatDateTime, formatTime } from '@fern/core/time/format';

// ---------------------------------------------------------------- FormLabel

/** Muted section label inside a form (space above, small gap below). */
export function FormLabel({ children }: { children: string }): ReactNode {
  const { space } = useFern();
  return (
    <FText variant="label" color="textMuted" style={{ marginTop: space.xl, marginBottom: space.s }}>
      {children}
    </FText>
  );
}

// ---------------------------------------------------------------- IconNameField

export interface IconNameFieldProps {
  /** the chosen icon name (null → `defaultIcon`) */
  icon: string | null;
  defaultIcon: string;
  /** the item color (ARGB) the tile is tinted with */
  color: number;
  name: string;
  onName: (name: string) => void;
  placeholder: string;
  autoFocus: boolean;
  onPickIcon: () => void;
}

/** Icon tile with a small pencil (opens the icon picker) next to the name field. */
export function IconNameField({
  icon,
  defaultIcon,
  color,
  name,
  onName,
  placeholder,
  autoFocus,
  onPickIcon,
}: IconNameFieldProps): ReactNode {
  const { colors, radius, space, touch } = useFern();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      {/* the pencil badge sits outside the tile (not clipped by its rounded corners, which clip the ripple) */}
      <View>
        <Tappable
          onPress={onPickIcon}
          accessibilityLabel={t('choose_icon')}
          hitSlop={(touch - 44) / 2}
          style={{ borderRadius: tileRadius(44) }}
        >
          <ItemIcon iconName={icon ?? defaultIcon} color={color} />
        </Tappable>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 18,
            height: 18,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceRaised,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={Icons.Edit} size={11} color="textMuted" />
        </View>
      </View>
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

// ---------------------------------------------------------------- AmountField

/** Big tappable amount (opens the `AmountSheet`). `label` is the accessibility label. */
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
      style={{
        minHeight: fieldHeight,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        paddingHorizontal: space.l,
        paddingVertical: space.m,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      <MoneyText amount={amount} currency={currency} size="L" style={{ flex: 1 }} />
      {/* the field's name isn't shown: the edit glyph says it (read after the amount) */}
      <View accessibilityLabel={label}>
        <Icon icon={Icons.Edit} size={18} color="textMuted" />
      </View>
    </Tappable>
  );
}

// ---------------------------------------------------------------- AccountField

/** The selected account (icon, name, currency) or a "Choose account" prompt; opens the account picker. */
export function AccountField({ account, onPress }: { account: Account | null; onPress: () => void }): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={account != null ? `${t('account')} ${account.name}` : 'Choose account'}
      style={{
        minHeight: fieldHeight,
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
          <IconTile icon={Icons.Wallet} size="s" background="surface" iconColor="textMuted" />
          <FText variant="bodyStrong" color="textMuted" style={{ flex: 1 }}>
            Choose account
          </FText>
        </>
      )}
      <Icon icon={Icons.ChevronDown} size={18} color="textSubtle" />
    </Tappable>
  );
}

// ---------------------------------------------------------------- DateTimeField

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
        minHeight: fieldHeight,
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

/**
 * Date (with weekday) + time tiles side by side. Each calls back so the screen can open the native picker
 * (`pickDate` / `pickTime` of `@fern/core/time/pickers`, or a VM event like `OnChangeDate`).
 */
export function DateTimeField({
  dateTime,
  onSetDate,
  onSetTime,
}: {
  dateTime: LocalDateTime;
  onSetDate: () => void;
  onSetTime: () => void;
}): ReactNode {
  const { space } = useFern();
  const date = formatDateTime(dateTime, { weekDay: true });
  const time = formatTime(dateTime.toLocalTime());
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      <FieldTile icon={Icons.Calendar} label={date} onPress={onSetDate} accessibilityLabel={`Date ${date}`} />
      <View style={{ flex: 0.7 }}>
        <FieldTile icon={Icons.Clock} label={time} onPress={onSetTime} accessibilityLabel={`Time ${time}`} />
      </View>
    </View>
  );
}
