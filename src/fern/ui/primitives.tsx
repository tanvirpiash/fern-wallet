/**
 * Fern primitives: text, icons, layout helpers, pressables, cards and user-color helpers.
 */
import { createContext, type ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type AccessibilityRole,
  type Insets,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Touchable } from 'react-native-gesture-handler';
import type { FernIcon } from './icons';
import { composeModifiers, composeViews } from './compose';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';
import { tileRadius, type FernColors, type FernType, type space as spaceScale } from './theme/tokens';

// ---------------------------------------------------------------- colors

type StringKeys<T> = { [K in keyof T]: T[K] extends string ? K : never }[keyof T];
/** A color token name (`'textMuted'`) or a raw color string (`'#1E6B4A'`). */
export type ColorRef = StringKeys<FernColors> | (string & {});

export function resolveColor(colors: FernColors, c: ColorRef): string {
  const v = (colors as unknown as Record<string, unknown>)[c];
  return typeof v === 'string' ? v : c;
}

/** Stored ARGB int (Kotlin `Color.toArgb()`) → `#RRGGBB` / `#RRGGBBAA`. */
export function argbToHex(argb: number): string {
  const v = argb >>> 0;
  const a = (v >>> 24) & 0xff;
  const rgb = (v & 0xffffff).toString(16).padStart(6, '0');
  return a === 0xff ? `#${rgb}` : `#${rgb}${a.toString(16).padStart(2, '0')}`;
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance of `#RRGGBB`. */
export function luminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Readable ink on top of an arbitrary (user) color. */
export function onColor(hex: string): string {
  return luminance(hex) > 0.42 ? '#15191A' : '#FFFFFF';
}

/** `#RRGGBB` + alpha 0..1 → `#RRGGBBAA`. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${a}`;
}

// ---------------------------------------------------------------- text

const TABULAR_BY_DEFAULT: ReadonlySet<FernType> = new Set(['display', 'amountXL', 'amountL', 'amountM', 'amountS']);

export interface FTextProps {
  variant?: FernType;
  color?: ColorRef;
  /** tabular numerals (default on for amount/display variants) */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
  numberOfLines?: number;
  /** shrink the font (down to `minimumFontScale`) instead of cutting the text at `numberOfLines` (amounts) */
  adjustsFontSizeToFit?: boolean;
  minimumFontScale?: number;
  selectable?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  accessibilityLabel?: string;
  /** e.g. `header` for screen and sheet titles (screen readers jump between headers) */
  accessibilityRole?: AccessibilityRole;
  /** id another view refers to (`accessibilityLabelledBy`: a field's label) */
  nativeID?: string;
}

export function FText({
  variant = 'body',
  color = 'text',
  tabular,
  align,
  numberOfLines,
  adjustsFontSizeToFit,
  minimumFontScale,
  selectable,
  style,
  children,
  accessibilityLabel,
  accessibilityRole,
  nativeID,
}: FTextProps): ReactNode {
  const { colors, type } = useFern();
  const tab = tabular ?? TABULAR_BY_DEFAULT.has(variant);
  return (
    <Text
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      minimumFontScale={minimumFontScale}
      selectable={selectable}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      nativeID={nativeID}
      style={[
        type[variant],
        { color: resolveColor(colors, color) },
        tab ? { fontVariant: ['tabular-nums'] } : null,
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------- icons

export function Icon({
  icon: IconComponent,
  size = 22,
  color = 'text',
  strokeWidth = 2,
}: {
  icon: FernIcon;
  size?: number;
  color?: ColorRef;
  strokeWidth?: number;
}): ReactNode {
  const { colors } = useFern();
  return <IconComponent size={size} color={resolveColor(colors, color)} strokeWidth={strokeWidth} />;
}

// ---------------------------------------------------------------- layout

type SpaceKey = Exclude<keyof typeof spaceScale, 'gutter' | 'fabClearance'>;
type GapRef = SpaceKey | number;

function gapValue(space: typeof spaceScale, g: GapRef | undefined): number | undefined {
  if (g == null) return undefined;
  return typeof g === 'number' ? g : space[g];
}

interface StackProps {
  gap?: GapRef;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  wrap?: boolean;
  flex?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Row({ gap, align = 'center', justify, wrap, flex, style, children }: StackProps): ReactNode {
  const { space } = useFern();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: align,
          justifyContent: justify,
          gap: gapValue(space, gap),
          flexWrap: wrap ? 'wrap' : undefined,
          flex,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Col({ gap, align, justify, flex, style, children }: StackProps): ReactNode {
  const { space } = useFern();
  return (
    <View
      style={[
        { flexDirection: 'column', alignItems: align, justifyContent: justify, gap: gapValue(space, gap), flex },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Fixed spacer (`size`) or flexible filler (`flex`). */
export function Gap({ size, flex }: { size?: GapRef; flex?: boolean }): ReactNode {
  const { space } = useFern();
  if (flex) return <View style={{ flex: 1 }} />;
  const v = gapValue(space, size ?? 'm');
  return <View style={{ width: v, height: v }} />;
}

/** Material 3's horizontal divider (Expo UI, Compose), 1 dp in `border`, indented by `inset`. */
export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }): ReactNode {
  const { colors } = useFern();
  const { HorizontalDivider } = composeViews();
  return (
    <View style={style}>
      <MaterialHost matchContents={{ vertical: true }}>
        <HorizontalDivider
          thickness={1}
          color={colors.border}
          modifiers={inset > 0 ? [composeModifiers().padding(inset, 0, 0, 0)] : undefined}
        />
      </MaterialHost>
    </View>
  );
}

// ---------------------------------------------------------------- pressables

export interface TappableProps {
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  /** shrink slightly while pressed (default true) */
  scale?: boolean;
  /** ripple bounded by the view (default) or a circle around it (icon buttons) */
  borderless?: boolean;
  rippleColor?: string;
  style?: StyleProp<ViewStyle>;
  /** extra touch area around the view (dp, or per side) */
  hitSlop?: number | Insets;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: { selected?: boolean; checked?: boolean; disabled?: boolean; expanded?: boolean };
  children?: ReactNode;
}

/**
 * Inside a `Tappable`: its content is read as one element (Android composes the row's text and the descriptions in
 * it), so a part that would be its own element (an amount) only describes itself instead.
 */
export const InTappable = createContext(false);

/** React Native's `Pressable` long-press delay (gesture-handler's `Touchable` defaults to 600 ms). */
const LONG_PRESS_MS = 500;

/**
 * The one pressable: Android ripple + press-scale. Everything tappable builds on it. It is gesture-handler's
 * `Touchable`: the ripple and the scale are drawn natively from the touch itself. (RN `Pressable` starts its ripple
 * from JavaScript, so any busy moment on the JS thread delayed the feedback of every tap.) A scroll that takes over
 * the touch cancels the press.
 */
export function Tappable({
  onPress,
  onLongPress,
  disabled,
  scale = true,
  borderless,
  rippleColor,
  style,
  hitSlop,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
  children,
}: TappableProps): ReactNode {
  const { colors, motion } = useFern();
  return (
    <Touchable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      disabled={disabled}
      hitSlop={hitSlop}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled, ...accessibilityState }}
      androidRipple={{ color: rippleColor ?? colors.ripple, borderless: borderless ?? false, foreground: true }}
      activeScale={scale ? motion.pressScale : 1}
      style={[{ overflow: borderless ? 'visible' : 'hidden' }, style]}
    >
      <InTappable value>{children}</InTappable>
    </Touchable>
  );
}

// ---------------------------------------------------------------- card

/**
 * True inside a card surface (`Card`, `ListGroup`, `GroupedRow`). Rows in a card go full-bleed (square pressed ripple and
 * `selected` tint; the card clips its own rounded corners); rows outside a card are rounded on their own.
 */
export const CardContext = createContext(false);

export type CardTone =
  | 'surface'
  | 'alt'
  | 'soft'
  | 'primary'
  | 'outline'
  | 'income'
  | 'expense'
  | 'transfer'
  | 'accent'
  | 'danger';

export interface CardProps {
  /**
   * `surface` (default: white card + hairline), `alt` (sunken), `soft` (brand tint), `primary` (filled brand), `outline`,
   * or a soft status tint: `income` / `expense` / `transfer` / `accent` (upcoming, warnings) / `danger` (overdue, errors)
   */
  tone?: CardTone;
  padding?: GapRef;
  onPress?: () => void;
  onLongPress?: () => void;
  /** a static card read as one element by screen readers (with `accessibilityLabel`); tappable cards always are */
  accessible?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { selected?: boolean; checked?: boolean; expanded?: boolean };
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/** A tone's Material 3 card: kind (filled / outlined), container and content colors, border. */
function cardTone(
  colors: FernColors,
  tone: CardTone,
): { readonly outlined: boolean; readonly container: string; readonly content: string; readonly border?: string } {
  switch (tone) {
    case 'surface':
      return { outlined: true, container: colors.surface, content: colors.text, border: colors.border };
    case 'alt':
      return { outlined: false, container: colors.surfaceAlt, content: colors.text };
    case 'soft':
      return { outlined: false, container: colors.primarySoft, content: colors.onPrimarySoft };
    case 'primary':
      return { outlined: false, container: colors.primary, content: colors.onPrimary };
    case 'outline':
      return { outlined: true, container: 'transparent', content: colors.text, border: colors.borderStrong };
    case 'income':
      return { outlined: false, container: colors.incomeSoft, content: colors.text };
    case 'expense':
      return { outlined: false, container: colors.expenseSoft, content: colors.text };
    case 'transfer':
      return { outlined: false, container: colors.transferSoft, content: colors.text };
    case 'accent':
      return { outlined: false, container: colors.accentSoft, content: colors.onAccentSoft };
    case 'danger':
      return { outlined: false, container: colors.dangerSoft, content: colors.danger };
  }
}

/** Style keys that place the card (go on the card); the rest lays out its content (go inside). */
const PLACEMENT = new Set([
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'minWidth',
  'maxWidth',
  'position',
  'top',
  'left',
  'right',
  'bottom',
  'start',
  'end',
  'zIndex',
]);

function splitCardStyle(style: StyleProp<ViewStyle>): { outer: ViewStyle; inner: ViewStyle } {
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(StyleSheet.flatten(style) ?? {})) {
    (PLACEMENT.has(key) ? outer : inner)[key] = value;
  }
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}

/**
 * Material 3's card (Expo UI, Compose; outlined for `surface` / `outline`, filled tints otherwise) with React Native
 * content: `style`'s placement (margins, flex, width) applies to the card, the rest (padding, gap, direction) lays out
 * its content. Tappable cards press through the card (`onPress`, `onLongPress`); a card with an
 * `accessibilityState` (expanded, selected) is read as one element with that state.
 */
export function Card({
  tone = 'surface',
  padding = 'l',
  onPress,
  onLongPress,
  accessible,
  accessibilityLabel,
  accessibilityState,
  style,
  children,
}: CardProps): ReactNode {
  const { colors, space } = useFern();
  const views = composeViews();
  const { clickable, combinedClickable, fillMaxWidth, semantics } = composeModifiers();
  const c = cardTone(colors, tone);
  const { outer, inner } = splitCardStyle(style);
  const pressable = onPress != null || onLongPress != null;
  const press = pressable
    ? [onLongPress != null ? combinedClickable({ onClick: onPress, onLongClick: onLongPress }) : clickable(onPress!)]
    : [];
  // one element for a screen reader, with a state the Compose card can't report (expanded, selected)
  const ownA11y = accessibilityState != null || accessible === true;
  const Kind = c.outlined ? views.OutlinedCard : views.Card;
  return (
    <View
      style={outer}
      accessible={ownA11y}
      accessibilityRole={ownA11y && pressable ? 'button' : undefined}
      accessibilityLabel={ownA11y ? accessibilityLabel : undefined}
      accessibilityState={accessibilityState}
      accessibilityActions={ownA11y && pressable ? [{ name: 'activate' }] : undefined}
      onAccessibilityAction={ownA11y && pressable ? () => onPress?.() : undefined}
      importantForAccessibility={ownA11y ? 'yes' : undefined}
    >
      <MaterialHost matchContents={{ vertical: true }}>
        <Kind
          colors={{ containerColor: c.container, contentColor: c.content }}
          border={c.border != null ? { width: 1, color: c.border } : undefined}
          modifiers={[
            fillMaxWidth(),
            ...press,
            ...(!ownA11y && accessibilityLabel != null ? [semantics({ contentDescription: accessibilityLabel })] : []),
          ]}
        >
          <views.RNHostView matchContents={{ vertical: true }}>
            <View
              style={[{ padding: gapValue(space, padding) }, inner]}
              importantForAccessibility={ownA11y ? 'no-hide-descendants' : undefined}
            >
              <CardContext value>{children}</CardContext>
            </View>
          </views.RNHostView>
        </Kind>
      </MaterialHost>
    </View>
  );
}

// ---------------------------------------------------------------- icon tile

export type IconTileTone = 'neutral' | 'primary' | 'accent' | 'income' | 'expense' | 'transfer' | 'danger';
export type IconTileSize = 's' | 'm' | 'l';

/** Tile and glyph size per `IconTile` size (dp). The radius follows `tileRadius(size)`. */
const ICON_TILE: Record<IconTileSize, { readonly tile: number; readonly glyph: number }> = {
  s: { tile: 32, glyph: 16 },
  m: { tile: 40, glyph: 20 },
  l: { tile: 52, glyph: 24 },
};

/**
 * An app icon (not a user category/account icon: that is `ItemIcon`) in a tinted tile: settings rows, info cards,
 * action grids. `size` s 32 / m 40 (the `ListRow` icon tile) / l 52; one radius per size (`tileRadius`), or a circle
 * with `round`. `filled` uses the solid tone color with readable ink instead of the soft tint.
 */
export function IconTile({
  icon,
  tone = 'neutral',
  size = 'm',
  filled,
  round,
  background,
  iconColor,
  style,
}: {
  icon: FernIcon;
  tone?: IconTileTone;
  size?: IconTileSize;
  /** solid tone color (`primary`, `income`…) with `onColor` ink */
  filled?: boolean;
  /** a circle instead of the rounded square */
  round?: boolean;
  /** overrides the tile fill (token name or color), e.g. `surface` on a sunken card */
  background?: ColorRef;
  /** overrides the glyph ink */
  iconColor?: ColorRef;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors } = useFern();
  const soft: Record<IconTileTone, { bg: string; fg: ColorRef }> = {
    neutral: { bg: colors.surfaceAlt, fg: 'text' },
    primary: { bg: colors.primarySoft, fg: 'onPrimarySoft' },
    accent: { bg: colors.accentSoft, fg: 'onAccentSoft' },
    income: { bg: colors.incomeSoft, fg: 'income' },
    expense: { bg: colors.expenseSoft, fg: 'expense' },
    transfer: { bg: colors.transferSoft, fg: 'transfer' },
    danger: { bg: colors.dangerSoft, fg: 'danger' },
  };
  const solid = tone === 'neutral' ? colors.text : colors[tone];
  const bg = background != null ? resolveColor(colors, background) : filled ? solid : soft[tone].bg;
  const fg = iconColor ?? (filled ? onColor(solid) : soft[tone].fg);
  const { tile, glyph } = ICON_TILE[size];
  return (
    <View
      style={[
        {
          width: tile,
          height: tile,
          borderRadius: round ? tile / 2 : tileRadius(tile),
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Icon icon={icon} size={glyph} color={fg} strokeWidth={filled ? 2.4 : 2} />
    </View>
  );
}

// ---------------------------------------------------------------- user color

export function ColorDot({
  color,
  size = 10,
  ring,
}: {
  color: number | string;
  size?: number;
  ring?: boolean;
}): ReactNode {
  const { colors } = useFern();
  const hex = typeof color === 'number' ? argbToHex(color) : color;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: hex,
        borderWidth: ring ? 2 : 0,
        borderColor: colors.surface,
      }}
    />
  );
}

// ---------------------------------------------------------------- badge

export type BadgeTone = 'neutral' | 'primary' | 'accent' | 'danger' | 'income' | 'expense' | 'transfer';

/**
 * A small pill for tags, types and statuses ("Borrowed", "#travel", "Required"). `size="s"` uses the overline style
 * (type labels on cards). With `onPress` it becomes tappable (48 dp touch target through hit slop).
 */
export function Badge({
  label,
  tone = 'neutral',
  size = 'm',
  icon,
  leading,
  onPress,
  style,
}: {
  label: string;
  tone?: BadgeTone;
  /** `m`: 26 dp, caption text; `s`: compact, overline text */
  size?: 's' | 'm';
  icon?: FernIcon;
  /** a node before the label (e.g. `<ColorDot />`); wins over `icon` */
  leading?: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const palette: Record<BadgeTone, { bg: string; fg: ColorRef }> = {
    neutral: { bg: colors.surfaceAlt, fg: 'text' },
    primary: { bg: colors.primarySoft, fg: 'onPrimarySoft' },
    accent: { bg: colors.accentSoft, fg: 'onAccentSoft' },
    danger: { bg: colors.dangerSoft, fg: 'danger' },
    income: { bg: colors.incomeSoft, fg: 'income' },
    expense: { bg: colors.expenseSoft, fg: 'expense' },
    transfer: { bg: colors.transferSoft, fg: 'transfer' },
  };
  const { bg, fg } = palette[tone];
  const base: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.s,
    borderRadius: radius.pill,
    backgroundColor: bg,
    // grows with the font scale; never wider than its container (a long tag name ends in "…")
    ...(size === 'm' ? { minHeight: 26 } : { paddingVertical: space.xxs }),
    maxWidth: '100%',
  };
  const body = (
    <>
      {leading ?? (icon ? <Icon icon={icon} size={12} color={fg} strokeWidth={2.6} /> : null)}
      <FText variant={size === 'm' ? 'caption' : 'overline'} color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </FText>
    </>
  );
  if (onPress) {
    return (
      <Tappable onPress={onPress} hitSlop={{ top: 11, bottom: 11 }} accessibilityLabel={label} style={[base, style]}>
        {body}
      </Tappable>
    );
  }
  return <View style={[base, style]}>{body}</View>;
}

// ---------------------------------------------------------------- avatar

/**
 * The first character a person sees in `s`: a whole emoji (`👩‍💻`, `🇧🇩`, `👍🏽`) or accented letter. `charAt(0)` took
 * half of an emoji's surrogate pair and drew a broken glyph. Without `Intl.Segmenter`: the first code point.
 */
export function firstGrapheme(s: string): string {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)) return segment;
    return '';
  }
  return Array.from(s)[0] ?? '';
}

/**
 * A round avatar: the first letter of `name`, or `icon` when there is no name (profile, people).
 * Brand-soft tint; `size` in dp (default 48).
 */
export function Avatar({
  name,
  icon,
  size = 48,
  style,
}: {
  name?: string | null;
  /** shown when `name` is blank */
  icon: FernIcon;
  size?: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors } = useFern();
  const initial = name != null && name.trim() !== '' ? firstGrapheme(name.trim()).toUpperCase() : null;
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {initial != null ? (
        <FText variant={size >= 56 ? 'h2' : size >= 40 ? 'h3' : 'label'} color="onPrimarySoft">
          {initial}
        </FText>
      ) : (
        <Icon icon={icon} size={Math.round(size * 0.46)} color="onPrimarySoft" />
      )}
    </View>
  );
}
