/**
 * Fern list building blocks: ItemIcon (user icons), MoneyText, ListRow, SectionHeader and the grouped-list pieces
 * (`ListGroup` for static cards of rows, `GroupedRow` + `groupPosition` for card groups rendered row by row in a
 * FlatList).
 */
import { Children, Fragment, isValidElement, use, type ReactNode } from 'react';
import {
  PixelRatio,
  useWindowDimensions,
  View,
  type AccessibilityRole,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { itemIconGlyph } from './itemIcons';
import { moneyParts, type MoneyKind } from './moneyText';
import {
  argbToHex,
  Card,
  CardContext,
  Divider,
  FText,
  Icon,
  IconTile,
  onColor,
  resolveColor,
  Tappable,
  type ColorRef,
  InTappable,
} from './primitives';
import { composeModifiers, composeTextStyle, composeViews } from './compose';
import { HostedContent } from './glyphView';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';
import { tileRadius, type FernType } from './theme/tokens';

// ---------------------------------------------------------------- ItemIcon

export type ItemIconSize = 's' | 'm' | 'l';
const TILE: Record<ItemIconSize, number> = { s: 32, m: 44, l: 64 };
/** One glyph size per tile (half the tile, like `IconTile`), whatever the icon: s 16 / m 22 / l 32. */
const GLYPH: Record<ItemIconSize, number> = { s: 16, m: 22, l: 32 };

/**
 * A user's category/account icon in a rounded tile tinted with the item's color. `iconName` is the stored value (an
 * classic name or `lucide:<glyph>`, see `itemIcons.ts`), drawn as a Lucide glyph of one size per tile size.
 * `color` is the stored ARGB int (null → brand tint). `fallback` is shown when the icon name is unknown.
 * `neutral` draws a plain `surfaceAlt` tile with `tint` ink instead (no user color: "Unspecified", form fields);
 * `background` changes that neutral fill (e.g. `incomeSoft` behind a transaction-type glyph). Radius: `tileRadius`.
 */
export function ItemIcon({
  iconName,
  color,
  size = 'm',
  fallback = Icons.Categories,
  neutral,
  tint = 'text',
  background,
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
  /** fill of a neutral tile (default `surfaceAlt`) */
  background?: ColorRef;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors } = useFern();
  const neutralBg = background != null ? resolveColor(colors, background) : colors.surfaceAlt;
  const bg = neutral ? neutralBg : color != null ? argbToHex(color).slice(0, 7) : colors.primarySoft;
  const fg = neutral ? resolveColor(colors, tint) : color != null ? onColor(bg) : colors.onPrimarySoft;
  const glyph = itemIconGlyph(iconName) ?? fallback;
  const tile = TILE[size];
  return (
    <View
      style={[
        {
          width: tile,
          height: tile,
          borderRadius: tileRadius(tile),
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Icon icon={glyph} size={GLYPH[size]} color={fg} />
    </View>
  );
}

// ---------------------------------------------------------------- MoneyText

export type { MoneyKind } from './moneyText';

/** What a screen reader says for an amount ("minus 12.50 USD"; "Hidden amount"), as `MoneyText` describes itself. */
export function moneySpoken(
  amount: number,
  currency: string,
  options: { kind?: MoneyKind; showSign?: boolean; compact?: boolean; hidden?: boolean } = {},
): string {
  if (options.hidden) return 'Hidden amount';
  const kind = options.kind ?? 'neutral';
  const showSign = options.showSign ?? (kind === 'income' || kind === 'expense');
  const { sign, number } = moneyParts(amount, currency, { kind, showSign, compact: options.compact });
  return `${sign === '−' ? 'minus ' : ''}${number} ${currency}`;
}
export type MoneySize = 'XL' | 'L' | 'M' | 'S';

const MONEY_VARIANT: Record<MoneySize, FernType> = { XL: 'amountXL', L: 'amountL', M: 'amountM', S: 'amountS' };
const CURRENCY_VARIANT: Record<MoneySize, FernType> = { XL: 'h3', L: 'label', M: 'caption', S: 'caption' };

/**
 * Whether an amount shrinks to fit its space (Android searches the font size on every layout of such a text).
 * Headlines always do. Row / card amounts (M, S) keep their full size and the text next to them gives way; they shrink
 * only when they could be wider than the row: a long text ("−12,345.67" and up) or a big font scale.
 */
function moneyShrinks(size: MoneySize, value: string, fontScale: number): boolean {
  return size === 'XL' || size === 'L' || value.length >= 10 || fontScale > 1.3;
}

/**
 * An amount with its currency. `kind` sets sign and color (income `+`, expense `−`); `neutral` keeps the value's own
 * sign; an amount shown as zero has no sign (`moneyParts`). `hidden` masks it (hide-balance setting). `compact` shortens big amounts (≥ 100k) to `1.25m` / `350k`
 * (Kotlin `shortenBigNumbers`).
 */
export function MoneyText({
  amount,
  currency,
  kind = 'neutral',
  size = 'M',
  colored: coloredProp,
  showSign: showSignProp,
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
  const colored = coloredProp ?? kind !== 'neutral';
  const showSign = showSignProp ?? (kind === 'income' || kind === 'expense');
  const { space } = useFern();
  const ink: ColorRef = color ?? (colored && kind !== 'neutral' ? kind : 'text');
  const { sign, number } = moneyParts(amount, currency, { kind, showSign, compact });
  const value = hidden ? '••••' : `${sign}${number}`;
  const shrinks = moneyShrinks(size, value, useWindowDimensions().fontScale);
  // its own element, except inside a tappable row or card: there it describes itself as part of the row
  const inRow = use(InTappable);
  return (
    <View
      accessible={!inRow}
      accessibilityLabel={moneySpoken(amount, currency, { kind, showSign: showSignProp, compact, hidden })}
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
      {/* one line, never cut ("1,234,5…" misread): an amount that could be wider than its row shrinks the digits,
          the others keep their width (`moneyShrinks`) */}
      <FText
        variant={MONEY_VARIANT[size]}
        color={ink}
        numberOfLines={1}
        adjustsFontSizeToFit={shrinks}
        minimumFontScale={shrinks ? 0.5 : undefined}
        style={{ flexShrink: shrinks ? 1 : 0 }}
      >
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
  /** max lines of the title (default 1; long option / switch labels wrap) */
  titleLines?: number;
  subtitle?: string | null;
  /** an `ItemIcon`, `Icon` tile, avatar, checkbox… */
  leading?: ReactNode;
  /** a plain icon in a neutral `IconTile` (40 dp, settings-style rows; `destructive` tints it `danger`) */
  icon?: FernIcon;
  /** right side: `MoneyText`, `Switch`, value text… */
  trailing?: ReactNode;
  /** short value text on the right (settings values) */
  value?: string;
  /**
   * What the trailing content says (e.g. `moneySpoken(…)` of an amount): read with the row as one element. Compose
   * can't merge the React Native trailing content into the row's description, so without it that content is read
   * on its own (right for controls).
   */
  trailingLabel?: string;
  chevron?: boolean;
  destructive?: boolean;
  /**
   * Picker state. `true`: tinted `primarySoft` background + a check after the trailing content; a11y `selected`.
   * Leave undefined on rows that aren't choices. On its own the row is rounded `l` (tint and ripple); inside a card
   * (`Card`, `ListGroup`, `GroupedRow`) it is full-bleed and the card clips the corners.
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

/**
 * Material 3's list item (Expo UI, Compose): the title (one line by default, ending in "…") and subtitle in Manrope,
 * React Native content leading (icon tile, item icon, avatar) and trailing (value, amount, controls, ✓ when selected,
 * chevron). Pressing goes through the item; a switch / checkbox / radio row reports its role and state natively, a
 * picker row its selection.
 */
export function ListRow({
  title,
  titleLines = 1,
  subtitle,
  leading,
  icon,
  trailing,
  value,
  trailingLabel,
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
  const { colors, type } = useFern();
  const views = composeViews();
  const m = composeModifiers();
  const checked = accessibilityState?.checked ?? false;
  const press = (): void => onPress?.();
  const interaction =
    disabled || (onPress == null && onLongPress == null)
      ? []
      : accessibilityRole === 'switch' || accessibilityRole === 'checkbox'
        ? [m.toggleable(checked, press, { role: accessibilityRole })]
        : accessibilityRole === 'radio'
          ? [m.selectable(checked, press, 'radioButton')]
          : selected != null
            ? [m.selectable(selected, press)]
            : onLongPress != null
              ? [m.combinedClickable({ onClick: onPress, onLongClick: onLongPress })]
              : [m.clickable(press)];
  const lead = leading ?? (icon ? <IconTile icon={icon} tone={destructive ? 'danger' : 'neutral'} /> : null);
  const hasTrailing = value != null || trailing != null || selected === true || chevron === true;
  return (
    <View style={[{ opacity: disabled ? 0.45 : 1 }, style]}>
      <MaterialHost matchContents={{ vertical: true }}>
        <views.ListItem
          colors={{ containerColor: selected ? colors.primarySoft : 'transparent' }}
          modifiers={[
            m.fillMaxWidth(),
            ...interaction,
            // the row reads its whole content (batch 4): title, subtitle, value and the trailing content's words
            ...(value != null || trailingLabel != null
              ? [
                  m.semantics({
                    contentDescription: [title, subtitle, value, trailingLabel].filter((it) => it).join(', '),
                  }),
                ]
              : []),
          ]}
        >
          <views.ListItem.HeadlineContent>
            <views.Text
              maxLines={titleLines}
              overflow="ellipsis"
              color={destructive ? colors.danger : colors.text}
              style={composeTextStyle(type.bodyStrong)}
            >
              {title}
            </views.Text>
          </views.ListItem.HeadlineContent>
          {subtitle ? (
            <views.ListItem.SupportingContent>
              <views.Text
                maxLines={2}
                overflow="ellipsis"
                color={colors.textMuted}
                style={composeTextStyle(type.caption)}
              >
                {subtitle}
              </views.Text>
            </views.ListItem.SupportingContent>
          ) : null}
          {lead != null && (
            <views.ListItem.LeadingContent>
              <HostedContent>{lead}</HostedContent>
            </views.ListItem.LeadingContent>
          )}
          {hasTrailing && (
            <views.ListItem.TrailingContent>
              <HostedContent hidden={trailingLabel != null}>
                {value != null && (
                  <FText variant="label" color="textMuted" numberOfLines={1}>
                    {value}
                  </FText>
                )}
                {trailing}
                {selected && <Icon icon={Icons.Check} size={20} color="primary" strokeWidth={2.6} />}
                {chevron && <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />}
              </HostedContent>
            </views.ListItem.TrailingContent>
          )}
        </views.ListItem>
      </MaterialHost>
    </View>
  );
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
        <Tappable
          onPress={onAction}
          borderless
          hitSlop={{ top: 15, bottom: 15, left: 10, right: 10 }}
          scale={false}
          accessibilityLabel={action}
        >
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
      collapsable={false}
      style={[
        {
          // Rows of one card are separate views. A row is rarely a whole number of physical pixels tall (64 dp + 1 dp
          // hairline = 170.6 px at 2.625x), so two rows met at an anti-aliased edge: a light seam that also cut the side
          // borders, and every row looked like its own square card. Each row after the first overlaps the previous one
          // by one physical pixel, so the backgrounds and borders cover each other instead of meeting at a blended edge.
          marginTop: top ? 0 : -1 / PixelRatio.get(),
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
      <CardContext value>{children}</CardContext>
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
    <Card padding={0} tone={tone} style={style}>
      {rows.map((row, i) => (
        <Fragment key={row.key ?? i}>
          {i > 0 && <Divider inset={inset} />}
          {row}
        </Fragment>
      ))}
    </Card>
  );
}
