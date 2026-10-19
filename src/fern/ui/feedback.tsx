/**
 * Fern feedback: EmptyState, Banner, Skeleton, Spinner, ProgressBar.
 */
import { useEffect, type ReactNode } from 'react';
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
import { FText, Icon, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- EmptyState

export function EmptyState({
  icon = Icons.Sparkles,
  title,
  message,
  action,
  onAction,
  style,
}: {
  icon?: FernIcon;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, space } = useFern();
  return (
    <View
      style={[{ alignItems: 'center', paddingVertical: space.huge, paddingHorizontal: space.xxl, gap: space.m }, style]}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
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
        <Tappable onPress={onDismiss} borderless hitSlop={12} accessibilityLabel="Dismiss">
          <Icon icon={Icons.Close} size={18} color={palette.fg} />
        </Tappable>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- Skeleton / Spinner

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
  const o = useSharedValue(0.55);
  useEffect(() => {
    o.set(withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.55, { duration: 700 })), -1));
  }, [o]);
  const pulse = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[{ width, height, borderRadius: r ?? radius.s, backgroundColor: colors.surfaceAlt }, pulse, style]}
    />
  );
}

/** A list-row-shaped skeleton. */
export function SkeletonRow(): ReactNode {
  const { space, radius } = useFern();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
        paddingHorizontal: space.l,
        paddingVertical: space.m,
      }}
    >
      <Skeleton width={44} height={44} radius={radius.m} />
      <View style={{ flex: 1, gap: space.s }}>
        <Skeleton width="55%" height={14} />
        <Skeleton width="35%" height={12} />
      </View>
      <Skeleton width={64} height={16} />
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
  height = 8,
  style,
}: {
  progress: number;
  tone?: 'primary' | 'accent' | 'income' | 'expense';
  height?: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, motion } = useFern();
  const p = Number.isFinite(progress) ? Math.max(0, progress) : 0;
  const over = p > 1;
  const w = useSharedValue(0);
  useEffect(() => {
    w.set(withSpring(Math.min(1, p), motion.spring.gentle));
  }, [p, w, motion.spring.gentle]);
  const fill = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}
      style={[{ height, borderRadius: height / 2, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }, style]}
    >
      <Animated.View
        style={[{ height, borderRadius: height / 2, backgroundColor: over ? colors.danger : colors[tone] }, fill]}
      />
    </View>
  );
}
