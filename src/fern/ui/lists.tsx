/**
 * Fern list building blocks: ItemIcon (user icons), MoneyText, ListRow, SectionHeader.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon as ComposeIcon, drawableIdentifier, painterResource } from '@ivy/compose/image';
import { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { argbToHex, FText, Icon, onColor, Tappable, type ColorRef } from './primitives';
import { useFern } from './theme/FernTheme';
import type { FernType } from './theme/tokens';

// ---------------------------------------------------------------- ItemIcon

export type ItemIconSize = 's' | 'm' | 'l';
const TILE: Record<ItemIconSize, number> = { s: 32, m: 44, l: 64 };
const GLYPH: Record<ItemIconSize, number> = { s: 24, m: 32, l: 48 };

/**
 * Resolves a stored category/account icon name to a drawable, like the Kotlin app: `ic_custom_<name>_<size>`, then the
 * "new format" (the name itself). Null when the app has no such icon.
 */
export function customIconDrawable(iconName: string | null, size: ItemIconSize): string | null {
  if (iconName == null) return null;
  const normalized = iconName.replaceAll(' ', '').trim().toLowerCase();
  return drawableIdentifier(`ic_custom_${normalized}_${size}`) ?? drawableIdentifier(normalized);
}

/**
 * A user's category/account icon in a rounded tile tinted with the item's color.
 * `color` is the stored ARGB int (null → brand tint). `fallback` is shown when the icon name is unknown.
 */
export function ItemIcon({
  iconName,
  color,
  size = 'm',
  fallback = Icons.Categories,
  style,
}: {
  iconName: string | null;
  color: number | null;
  size?: ItemIconSize;
  fallback?: FernIcon;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius } = useFern();
  const bg = color != null ? argbToHex(color).slice(0, 7) : colors.primarySoft;
  const fg = color != null ? onColor(bg) : colors.onPrimarySoft;
  const drawable = customIconDrawable(iconName, size === 'l' ? 'l' : size === 'm' ? 'm' : 's');
  const tile = TILE[size];
  return (
    <View
      style={[
        {
          width: tile,
          height: tile,
          borderRadius: size === 'l' ? radius.l : size === 'm' ? radius.m : radius.s,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {drawable ? (
        <ComposeIcon
          painter={painterResource(drawable)}
          tint={Color(parseInt(`FF${fg.slice(1)}`, 16))}
          modifier={Modifier.size(GLYPH[size])}
        />
      ) : (
        <Icon icon={fallback} size={Math.round(tile * 0.5)} color={fg} />
      )}
    </View>
  );
}

// ---------------------------------------------------------------- MoneyText

export type MoneyKind = 'income' | 'expense' | 'transfer' | 'neutral';
export type MoneySize = 'XL' | 'L' | 'M' | 'S';

const MONEY_VARIANT: Record<MoneySize, FernType> = { XL: 'amountXL', L: 'amountL', M: 'amountM', S: 'amountS' };
const CURRENCY_VARIANT: Record<MoneySize, FernType> = { XL: 'h3', L: 'label', M: 'caption', S: 'caption' };

/**
 * An amount with its currency. `kind` sets sign and color (income `+`, expense `−`); `neutral` keeps the value's own
 * sign. `hidden` masks it (hide-balance setting).
 */
export function MoneyText({
  amount,
  currency,
  kind = 'neutral',
  size = 'M',
  colored = kind !== 'neutral',
  showSign = kind === 'income' || kind === 'expense',
  hidden,
  color,
  align = 'left',
  style,
}: {
  amount: number;
  currency: string;
  kind?: MoneyKind;
  size?: MoneySize;
  /** color by kind (default: on for income/expense/transfer) */
  colored?: boolean;
  showSign?: boolean;
  hidden?: boolean;
  /** overrides the kind color */
  color?: ColorRef;
  align?: 'left' | 'right' | 'center';
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  const ink: ColorRef = color ?? (colored && kind !== 'neutral' ? kind : 'text');
  const sign = showSign ? (kind === 'income' ? '+' : kind === 'expense' ? '−' : '') : amount < 0 ? '−' : '';
  const value = hidden ? '••••' : `${sign}${format(Math.abs(amount), currency)}`;
  return (
    <View
      accessible
      accessibilityLabel={
        hidden ? 'Hidden amount' : `${sign === '−' ? 'minus ' : ''}${format(Math.abs(amount), currency)} ${currency}`
      }
      style={[
        {
          flexDirection: 'row',
          alignItems: 'baseline',
          gap: size === 'XL' ? space.s : space.xs,
          justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
        },
        style,
      ]}
    >
      <FText variant={MONEY_VARIANT[size]} color={ink} numberOfLines={1} style={{ flexShrink: 1 }}>
        {value}
      </FText>
      <FText variant={CURRENCY_VARIANT[size]} color={colored && kind !== 'neutral' ? ink : 'textMuted'}>
        {currency}
      </FText>
    </View>
  );
}

// ---------------------------------------------------------------- ListRow

export interface ListRowProps {
  title: string;
  subtitle?: string | null;
  /** an `ItemIcon`, `Icon` tile, avatar, checkbox… */
  leading?: ReactNode;
  /** a plain icon in a neutral tile (settings-style rows) */
  icon?: FernIcon;
  /** right side: `MoneyText`, `Switch`, value text… */
  trailing?: ReactNode;
  /** short value text on the right (settings values) */
  value?: string;
  chevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function ListRow({
  title,
  subtitle,
  leading,
  icon,
  trailing,
  value,
  chevron,
  destructive,
  onPress,
  onLongPress,
  disabled,
  style,
}: ListRowProps): ReactNode {
  const { colors, radius, space } = useFern();
  const body = (
    <>
      {leading}
      {icon && !leading && (
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.s,
            backgroundColor: destructive ? colors.dangerSoft : colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={icon} size={20} color={destructive ? 'danger' : 'text'} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <FText variant="bodyStrong" color={destructive ? 'danger' : 'text'} numberOfLines={1}>
          {title}
        </FText>
        {subtitle ? (
          <FText variant="caption" color="textMuted" numberOfLines={2}>
            {subtitle}
          </FText>
        ) : null}
      </View>
      {value != null && (
        <FText variant="label" color="textMuted" numberOfLines={1} style={{ maxWidth: '40%' }}>
          {value}
        </FText>
      )}
      {trailing}
      {chevron && <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />}
    </>
  );
  const rowStyle: StyleProp<ViewStyle> = [
    {
      minHeight: 60,
      paddingHorizontal: space.l,
      paddingVertical: space.m,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.m,
      opacity: disabled ? 0.45 : 1,
    },
    style,
  ];
  if (onPress || onLongPress) {
    return (
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled}
        scale={false}
        accessibilityLabel={title}
        style={rowStyle}
      >
        {body}
      </Tappable>
    );
  }
  return <View style={rowStyle}>{body}</View>;
}

// ---------------------------------------------------------------- SectionHeader

export function SectionHeader({
  title,
  action,
  onAction,
  trailing,
  style,
}: {
  title: string;
  /** small text button on the right */
  action?: string;
  onAction?: () => void;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: space.xl,
          paddingBottom: space.s,
          minHeight: 44,
        },
        style,
      ]}
    >
      <FText variant="overline" color="textMuted">
        {title}
      </FText>
      {trailing}
      {action && onAction && (
        <Tappable onPress={onAction} borderless hitSlop={10} scale={false} accessibilityLabel={action}>
          <FText variant="label" color="primary">
            {action}
          </FText>
        </Tappable>
      )}
    </View>
  );
}
