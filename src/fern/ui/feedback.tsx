/**
 * Fern feedback: EmptyState, Banner, Skeleton (+ `SkeletonRow` / `SkeletonList`), Spinner, ProgressBar.
 */
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Button } from './actions';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { Divider, FText, Icon, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';
import { tileRadius } from './theme/tokens';

// ---------------------------------------------------------------- EmptyState

export function EmptyState({
  icon = Icons.Sparkles,
  title,
  message,
  action,
  onAction,
  fill,
  style,
}: {
  icon?: FernIcon;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
  /**
   * The empty list is the screen's content: center it vertically in the space left under the list header (the list's
   * `contentContainerStyle` needs `flexGrow: 1`). Every full-screen list does this, so empty screens look alike.
   */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <View
      style={[
        { alignItems: 'center', paddingVertical: space.huge, paddingHorizontal: space.xxl, gap: space.m },
        fill && { flex: 1, justifyContent: 'center' },
        style,
      ]}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: radius.pill,
          backgroundColor: colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: space.xs,
        }}
      >
        <Icon icon={icon} size={30} color="onPrimarySoft" />
      </View>
      <FText variant="h3" align="center">
        {title}
      </FText>
      {message && (
        <FText variant="body" color="textMuted" align="center">
          {message}
        </FText>
      )}
      {action && onAction && (
        <Button
          label={action}
          onPress={onAction}
          variant="tonal"
          size="s"
          style={{ marginTop: space.s, alignSelf: 'center' }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------- Banner

export type BannerTone = 'info' | 'success' | 'warning' | 'danger';

export function Banner({
  tone = 'info',
  title,
  message,
  action,
  onAction,
  onDismiss,
  icon,
  style,
}: {
  tone?: BannerTone;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  icon?: FernIcon;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const palette = {
    info: { bg: colors.surfaceAlt, fg: colors.text, icon: Icons.Info },
    success: { bg: colors.primarySoft, fg: colors.onPrimarySoft, icon: Icons.Success },
    warning: { bg: colors.accentSoft, fg: colors.onAccentSoft, icon: Icons.Warning },
    danger: { bg: colors.dangerSoft, fg: colors.danger, icon: Icons.Error },
  }[tone];
  return (
    <View
      accessibilityRole="alert"
      style={[
        { backgroundColor: palette.bg, borderRadius: radius.l, padding: space.l, flexDirection: 'row', gap: space.m },
        style,
      ]}
    >
      <Icon icon={icon ?? palette.icon} size={20} color={palette.fg} />
      <View style={{ flex: 1, gap: space.xs }}>
        <FText variant="bodyStrong" color={palette.fg}>
          {title}
        </FText>
        {message && (
          <FText variant="caption" color={palette.fg} style={{ opacity: 0.85 }}>
            {message}
          </FText>
        )}
        {action && onAction && (
          <Tappable
            onPress={onAction}
            scale={false}
            borderless
            hitSlop={{ top: 15, bottom: 15, left: space.s, right: space.s }}
            accessibilityLabel={action}
            style={{ alignSelf: 'flex-start', marginTop: space.xs }}
          >
            <FText variant="label" color={palette.fg} style={{ textDecorationLine: 'underline' }}>
              {action}
            </FText>
          </Tappable>
        )}
      </View>
      {onDismiss && (
        <Tappable onPress={onDismiss} borderless hitSlop={15} accessibilityLabel="Dismiss">
          <Icon icon={Icons.Close} size={18} color={palette.fg} />
        </Tappable>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- Skeleton / Spinner

/** Inside a `Pulse`: skeleton blocks stay still, the pulse animates them all at once. */
const InPulse = createContext(false);

type PulseProps = { style?: StyleProp<ViewStyle>; children?: ReactNode } & Pick<
  React.ComponentProps<typeof View>,
  'accessible' | 'accessibilityRole' | 'accessibilityLabel'
>;

/** One pulsing view for every skeleton block inside (one animation instead of one per block). */
function Pulse(props: PulseProps): ReactNode {
  return use(InPulse) ? <View {...props} /> : <PulsingView {...props} />;
}

function PulsingView({ children, style, ...rest }: PulseProps): ReactNode {
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.set(withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 700 })), -1));
  }, [o]);
  const pulse = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <Animated.View {...rest} style={[style, pulse]}>
      <InPulse value>{children}</InPulse>
    </Animated.View>
  );
}

/** Pulsing placeholder block (loading state in the shape of the content). */
export function Skeleton({
  width = '100%',
  height = 16,
  radius: r,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius } = useFern();
  const block = (
    <View style={[{ width, height, borderRadius: r ?? radius.s, backgroundColor: colors.surfaceAlt }, style]} />
  );
  return use(InPulse) ? block : <Pulse>{block}</Pulse>;
}

export interface SkeletonRowProps {
  /** `'row'` (default): a `ListRow`-shaped line; `'card'`: the row in its own card (account, budget, report cards) */
  variant?: 'row' | 'card';
  /** `'icon'` 44 dp item tile (default), `'avatar'` round 40 dp, `'none'` (text rows) */
  leading?: 'icon' | 'avatar' | 'none';
  /** `'amount'` one amount bar on the right (default), `'stacked'` amount over a caption (balance + base currency), `'none'` */
  trailing?: 'amount' | 'stacked' | 'none';
  /** the second line is a thin share bar (budgets, report categories); the amount moves up next to the title */
  progress?: boolean;
  /** `card` only: a big amount line and two stat columns under the row (`AccountCard`, `CategoryRow` cards) */
  stats?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Leading inset of the hairline between grouped skeleton rows (lines up with the title, like `ListGroup`). */
function skeletonInset(leading: SkeletonRowProps['leading'], space: { l: number; m: number }): number {
  return leading === 'none' ? space.l : space.l + (leading === 'avatar' ? 40 : 44) + space.m;
}

/**
 * A loading placeholder in the shape of a list row or card. Pick the variant that matches the real content:
 *
 *   <SkeletonRow />                                   // transaction / category row: tile, two lines, amount
 *   <SkeletonRow leading="avatar" trailing="none" />  // people, files
 *   <SkeletonRow variant="card" stats />              // account card
 *   <SkeletonRow variant="card" progress />           // budget / report share card
 *
 * Several rows: `SkeletonList`.
 */
export function SkeletonRow({
  variant = 'row',
  leading = 'icon',
  trailing = 'amount',
  progress,
  stats,
  style,
}: SkeletonRowProps): ReactNode {
  const { colors, space, radius } = useFern();
  const card = variant === 'card';
  const amount = <Skeleton width={64} height={16} />;
  const right =
    trailing === 'none' ? null : trailing === 'stacked' ? (
      <View style={{ alignItems: 'flex-end', gap: space.s }}>
        {amount}
        <Skeleton width={44} height={12} />
      </View>
    ) : (
      amount
    );
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      {leading === 'icon' && <Skeleton width={44} height={44} radius={tileRadius(44)} />}
      {leading === 'avatar' && <Skeleton width={40} height={40} radius={20} />}
      <View style={{ flex: 1, gap: space.s }}>
        {progress ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
              <View style={{ flex: 1 }}>
                <Skeleton width="60%" height={14} />
              </View>
              {trailing !== 'none' && amount}
            </View>
            <Skeleton width="100%" height={6} radius={3} />
          </>
        ) : (
          <>
            <Skeleton width="55%" height={14} />
            <Skeleton width="35%" height={12} />
          </>
        )}
      </View>
      {!progress && right}
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[
        card
          ? {
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.l,
              padding: space.l,
            }
          : { paddingHorizontal: space.l, paddingVertical: space.m, minHeight: 60, justifyContent: 'center' },
        style,
      ]}
    >
      <Pulse style={{ gap: space.m }}>
        {row}
        {card && stats && (
          <>
            <Skeleton width="45%" height={24} />
            <View style={{ flexDirection: 'row', gap: space.l }}>
              <View style={{ flex: 1, gap: space.xs }}>
                <Skeleton width="60%" height={10} />
                <Skeleton width="45%" height={13} />
              </View>
              <View style={{ flex: 1, gap: space.xs }}>
                <Skeleton width="60%" height={10} />
                <Skeleton width="45%" height={13} />
              </View>
            </View>
          </>
        )}
      </Pulse>
    </View>
  );
}

/**
 * `count` skeleton rows in the list's shape: `grouped` puts `row`s in one card with inset hairlines (`ListGroup` /
 * `GroupedRow` lists), `card` rows stack with the list gap. Screen readers get one "Loading" element.
 */
export function SkeletonList({
  count = 3,
  grouped,
  style,
  ...row
}: Omit<SkeletonRowProps, 'style'> & {
  count?: number;
  /** rows inside one card with hairlines (ignored for `variant="card"`) */
  grouped?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const card = row.variant === 'card';
  const inCard = grouped && !card;
  const keys = Array.from({ length: count }, (_, i) => i);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[
        inCard && {
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.l,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Pulse style={{ gap: card ? space.s : 0 }}>
        {keys.map((i) => (
          <View key={i} importantForAccessibility="no-hide-descendants">
            {inCard && i > 0 && <Divider inset={skeletonInset(row.leading, space)} />}
            <SkeletonRow {...row} />
          </View>
        ))}
      </Pulse>
    </View>
  );
}

export function Spinner({ size = 'large', color }: { size?: 'small' | 'large'; color?: string }): ReactNode {
  const { colors } = useFern();
  return <ActivityIndicator size={size} color={color ?? colors.primary} />;
}

// ---------------------------------------------------------------- ProgressBar

/**
 * `progress` 0..1 (values above 1 mean "over": the bar turns `danger`). `tone` picks the normal color.
 */
export function ProgressBar({
  progress,
  tone = 'primary',
  color,
  height = 8,
  animateIn = true,
  style,
}: {
  progress: number;
  tone?: 'primary' | 'accent' | 'income' | 'expense';
  /** fill color instead of `tone` (e.g. a category's own color via `argbToHex`); "over" still turns `danger` */
  color?: string;
  height?: number;
  /** grow from 0 on mount (default); false = start at `progress` (bars re-mounted per step, e.g. onboarding) */
  animateIn?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, motion } = useFern();
  const p = Number.isFinite(progress) ? Math.max(0, progress) : 0;
  const over = p > 1;
  const w = useSharedValue(animateIn ? 0 : Math.min(1, p));
  useEffect(() => {
    w.set(withSpring(Math.min(1, p), motion.spring.gentle));
  }, [p, w, motion.spring.gentle]);
  // The fill is as wide as the track and slides in from the left (clipped): animating its width laid the screen out
  // again on every frame. Hidden until the track is measured.
  const [trackWidth, setTrackWidth] = useState(0);
  const fill = useAnimatedStyle(() => ({ transform: [{ translateX: (w.get() - 1) * trackWidth }] }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={[{ height, borderRadius: height / 2, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }, style]}
    >
      <Animated.View
        style={[
          {
            height,
            width: '100%',
            borderRadius: height / 2,
            backgroundColor: over ? colors.danger : (color ?? colors[tone]),
            opacity: trackWidth > 0 ? 1 : 0,
          },
          fill,
        ]}
      />
    </View>
  );
}
