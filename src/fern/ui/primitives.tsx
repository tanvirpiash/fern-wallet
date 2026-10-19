/**
 * Fern primitives: text, icons, layout helpers, pressables, cards and user-color helpers.
 */
import type { ReactNode } from 'react';
import {
  Pressable,
  Text,
  View,
  type AccessibilityRole,
  type GestureResponderEvent,
  type Insets,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { createAnimatedComponent, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { FernIcon } from './icons';
import { useFern } from './theme/FernTheme';
import type { FernColors, FernType, space as spaceScale } from './theme/tokens';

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
  selectable?: boolean;
  style?: StyleProp<TextStyle>;
  children?: ReactNode;
  accessibilityLabel?: string;
}

export function FText({
  variant = 'body',
  color = 'text',
  tabular,
  align,
  numberOfLines,
  selectable,
  style,
  children,
  accessibilityLabel,
}: FTextProps): ReactNode {
  const { colors, type } = useFern();
  const tab = tabular ?? TABULAR_BY_DEFAULT.has(variant);
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      accessibilityLabel={accessibilityLabel}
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

type SpaceKey = Exclude<keyof typeof spaceScale, 'gutter'>;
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

export function Divider({ inset = 0, style }: { inset?: number; style?: StyleProp<ViewStyle> }): ReactNode {
  const { colors } = useFern();
  return <View style={[{ height: 1, backgroundColor: colors.border, marginLeft: inset }, style]} />;
}

// ---------------------------------------------------------------- pressables

export interface TappableProps {
  onPress?: (e: GestureResponderEvent) => void;
  onLongPress?: (e: GestureResponderEvent) => void;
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
  accessibilityState?: { selected?: boolean; checked?: boolean; disabled?: boolean };
  children?: ReactNode;
}

const AnimatedPressable = createAnimatedComponent(Pressable);

/** The one pressable: Android ripple + spring press-scale. Everything tappable builds on it. */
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
  const s = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ disabled, ...accessibilityState }}
      android_ripple={{ color: rippleColor ?? colors.ripple, borderless: borderless ?? false, foreground: true }}
      onPressIn={() => {
        if (scale) s.set(withSpring(motion.pressScale, motion.spring.snappy));
      }}
      onPressOut={() => {
        if (scale) s.set(withSpring(1, motion.spring.snappy));
      }}
      style={[{ overflow: borderless ? 'visible' : 'hidden' }, style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ---------------------------------------------------------------- card

export type CardTone = 'surface' | 'alt' | 'soft' | 'primary' | 'outline';

export interface CardProps {
  tone?: CardTone;
  padding?: GapRef;
  radius?: 'm' | 'l' | 'xl';
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Card({
  tone = 'surface',
  padding = 'l',
  radius: r = 'l',
  onPress,
  onLongPress,
  accessibilityLabel,
  style,
  children,
}: CardProps): ReactNode {
  const { colors, radius, space } = useFern();
  const toneStyle: ViewStyle =
    tone === 'surface'
      ? { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }
      : tone === 'alt'
        ? { backgroundColor: colors.surfaceAlt }
        : tone === 'soft'
          ? { backgroundColor: colors.primarySoft }
          : tone === 'primary'
            ? { backgroundColor: colors.primary }
            : { borderWidth: 1, borderColor: colors.borderStrong };
  const base: ViewStyle = { borderRadius: radius[r], padding: gapValue(space, padding), ...toneStyle };
  if (onPress || onLongPress) {
    return (
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={accessibilityLabel}
        style={[base, style]}
      >
        {children}
      </Tappable>
    );
  }
  return <View style={[base, style]}>{children}</View>;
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
    ...(size === 'm' ? { height: 26 } : { paddingVertical: space.xxs }),
  };
  const body = (
    <>
      {leading ?? (icon ? <Icon icon={icon} size={12} color={fg} strokeWidth={2.6} /> : null)}
      <FText variant={size === 'm' ? 'caption' : 'overline'} color={fg} numberOfLines={1}>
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
  const initial = name != null && name.trim() !== '' ? name.trim().charAt(0).toUpperCase() : null;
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
