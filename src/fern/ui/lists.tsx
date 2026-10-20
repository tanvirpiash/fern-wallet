/**
 * Fern list building blocks: ItemIcon (user icons), MoneyText, ListRow, SectionHeader and the grouped-list pieces
 * (`ListGroup` for static cards of rows, `GroupedRow` + `groupPosition` for card groups rendered row by row in a
 * FlatList).
 */
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Image, View, type AccessibilityRole, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { formatAmount, shortenAmount, shouldShortAmount } from '@ivy/core/money/format';
import { drawables } from './drawables';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { argbToHex, Card, Divider, FText, Icon, onColor, resolveColor, Tappable, type ColorRef } from './primitives';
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
  const name = `ic_custom_${normalized}_${size}`;
  return drawables[name] != null ? name : drawables[normalized] != null ? normalized : null;
}

/** Kotlin Compose SrcIn tint of a vector: every painted color becomes `hex` (per-element opacity kept). */
const tintCache = new Map<string, string>();
function tintSvg(svg: string, hex: string): string {
  const key = `${hex}|${svg}`;
  let out = tintCache.get(key);
  if (out === undefined) {
    out = svg
      .replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${hex}"`)
      .replace(/stop-color="[^"]*"/g, `stop-color="${hex}"`);
    tintCache.set(key, out);
  }
  return out;
}

/** A drawable of `drawables` as a `size` × `size` glyph tinted `#RRGGBB` (other XML drawables draw nothing). */
function DrawableGlyph({ name, size, tint }: { name: string; size: number; tint: string }): ReactNode {
  const entry = drawables[name];
  const hex = tint.slice(0, 7).toUpperCase();
  if (entry?.kind === 'vector') {
    return (
      <View style={{ width: size, height: size }} pointerEvents="none">
        <SvgXml xml={tintSvg(entry.svg, hex)} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
      </View>
    );
  }
  if (entry?.kind === 'bitmap') {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ');
    return (
      <Image
        source={entry.source}
        resizeMode="contain"
        style={{ width: size, height: size, tintColor: `rgb(${rgb})` }}
      />
    );
  }
  return null;
}

/**
 * A user's category/account icon in a rounded tile tinted with the item's color.
 * `color` is the stored ARGB int (null → brand tint). `fallback` is shown when the icon name is unknown.
 * `neutral` draws a plain `surfaceAlt` tile with `tint` ink instead (no user color: "Unspecified", form fields).
 */
export function ItemIcon({
  iconName,
  color,
  size = 'm',
  fallback = Icons.Categories,
  neutral,
  tint = 'text',
  style,
}: {
  iconName: string | null;
  color: number | null;
  size?: ItemIconSize;
  fallback?: FernIcon;
  /** neutral tile (ignores `color`) */
  neutral?: boolean;
  /** ink of a neutral tile (default `text`); a token name or `#RRGGBB` */
  tint?: ColorRef;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius } = useFern();
  const bg = neutral ? colors.surfaceAlt : color != null ? argbToHex(color).slice(0, 7) : colors.primarySoft;
  const fg = neutral ? resolveColor(colors, tint) : color != null ? onColor(bg) : colors.onPrimarySoft;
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
        <DrawableGlyph name={drawable} size={GLYPH[size]} tint={fg} />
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
 * sign. `hidden` masks it (hide-balance setting). `compact` shortens big amounts (≥ 100k) to `1.25m` / `350k`
 * (Kotlin `shortenBigNumbers`).
 */
export function MoneyText({
  amount,
  currency,
  kind = 'neutral',
  size = 'M',
  colored = kind !== 'neutral',
  showSign = kind === 'income' || kind === 'expense',
  hidden,
  compact,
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
  /** shorten amounts ≥ 100k (`1.25m`, `350k`) */
  compact?: boolean;
  /** overrides the kind color */
  color?: ColorRef;
  align?: 'left' | 'right' | 'center';
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  const ink: ColorRef = color ?? (colored && kind !== 'neutral' ? kind : 'text');
  const sign = showSign ? (kind === 'income' ? '+' : kind === 'expense' ? '−' : '') : amount < 0 ? '−' : '';
  const abs = Math.abs(amount);
  const number = compact && shouldShortAmount(abs) ? shortenAmount(abs) : formatAmount(abs, currency);
  const value = hidden ? '••••' : `${sign}${number}`;
  return (
    <View
      accessible
      accessibilityLabel={hidden ? 'Hidden amount' : `${sign === '−' ? 'minus ' : ''}${number} ${currency}`}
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
  /**
   * Picker state. `true`: tinted `primarySoft` background + a check after the trailing content; a11y `selected`.
   * Leave undefined on rows that aren't choices.
   */
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  /** default `button` (e.g. `radio` / `switch` for selection rows) */
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: { selected?: boolean; checked?: boolean };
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
  selected,
  onPress,
  onLongPress,
  disabled,
  accessibilityRole,
  accessibilityState,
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
      {selected && <Icon icon={Icons.Check} size={20} color="primary" strokeWidth={2.6} />}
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
    selected && { backgroundColor: colors.primarySoft, borderRadius: radius.l },
    style,
  ];
  const a11yState = selected != null ? { selected, ...accessibilityState } : accessibilityState;
  if (onPress || onLongPress) {
    return (
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        disabled={disabled}
        scale={false}
        accessibilityLabel={title}
        accessibilityRole={accessibilityRole}
        accessibilityState={a11yState}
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

// ---------------------------------------------------------------- grouped lists

/** Where a row sits in a card group (`'single'` = a card of its own). */
export type GroupPosition = 'single' | 'first' | 'middle' | 'last';

/** The position of row `index` in a group of `count` rows. */
export function groupPosition(index: number, count: number): GroupPosition {
  if (count <= 1) return 'single';
  if (index === 0) return 'first';
  return index === count - 1 ? 'last' : 'middle';
}

/**
 * One row of a card group rendered item by item (FlatList friendly): the first row rounds the top corners, the last
 * the bottom ones, rows after the first get an inset hairline on top. Build the positions with `groupPosition`.
 *
 *   renderItem={({ item }) => <GroupedRow position={item.pos} dividerInset={72}><ListRow … /></GroupedRow>}
 */
export function GroupedRow({
  position,
  dividerInset = 0,
  style,
  children,
}: {
  position: GroupPosition;
  /** left inset of the hairline above this row (line it up with the row text) */
  dividerInset?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}): ReactNode {
  const { colors, radius } = useFern();
  const top = position === 'single' || position === 'first';
  const bottom = position === 'single' || position === 'last';
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: top ? 1 : 0,
          borderBottomWidth: bottom ? 1 : 0,
          borderTopLeftRadius: top ? radius.l : 0,
          borderTopRightRadius: top ? radius.l : 0,
          borderBottomLeftRadius: bottom ? radius.l : 0,
          borderBottomRightRadius: bottom ? radius.l : 0,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {!top && <Divider inset={dividerInset} />}
      {children}
    </View>
  );
}

/**
 * A card of rows (`ListRow`s, form rows) with inset hairlines between them. Falsy children (conditional rows) are
 * skipped, so dividers only sit between rendered rows. For long lists use `GroupedRow` in a FlatList.
 */
export function ListGroup({
  children,
  inset = 68,
  tone = 'surface',
  style,
}: {
  children?: ReactNode;
  /** divider indent (default 68: row padding 16 + icon tile 40 + gap 12; 72 for 44 dp tiles, 16 for text rows) */
  inset?: number;
  tone?: 'surface' | 'alt';
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Card padding={0} tone={tone} style={[{ overflow: 'hidden' }, style]}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 && <Divider inset={inset} />}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}
