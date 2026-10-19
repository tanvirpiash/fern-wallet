/**
 * Fern selection controls: Chip, Segmented, Switch, Checkbox, Radio, RadioRow.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { ListRow } from './lists';
import { FText, Icon, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- Chip

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** a leading icon or a node (e.g. `<ColorDot />`) */
  icon?: FernIcon;
  leading?: ReactNode;
  /** small × to remove (filter chips) */
  onRemove?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** 36 dp tall; the touch target is 48 dp (vertical hit slop). */
export function Chip({ label, selected, onPress, onLongPress, icon, leading, onRemove, style }: ChipProps): ReactNode {
  const { colors, radius } = useFern();
  const fg = selected ? colors.onPrimarySoft : colors.text;
  return (
    <Tappable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[
        {
          height: 36,
          paddingLeft: icon || leading ? 10 : 14,
          paddingRight: onRemove ? 6 : 14,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderWidth: 1,
          borderColor: selected ? colors.primarySoft : colors.border,
        },
        style,
      ]}
    >
      {leading}
      {icon && <Icon icon={selected ? Icons.Check : icon} size={16} color={fg} />}
      <FText variant="label" color={fg} numberOfLines={1}>
        {label}
      </FText>
      {onRemove && (
        <Tappable
          onPress={onRemove}
          borderless
          hitSlop={8}
          accessibilityLabel={`Remove ${label}`}
          style={{ padding: 4 }}
        >
          <Icon icon={Icons.Close} size={14} color={fg} />
        </Tappable>
      )}
    </Tappable>
  );
}

// ---------------------------------------------------------------- Segmented

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: FernIcon;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
  style,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  /** shows the value but ignores taps (dimmed) */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, motion, elevation } = useFern();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const pad = 4;
  const segW = width > 0 ? (width - pad * 2) / options.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(withSpring(index * segW, motion.spring.snappy));
  }, [index, segW, x, motion.spring.snappy]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        {
          height: 44,
          borderRadius: radius.pill,
          backgroundColor: colors.surfaceAlt,
          padding: pad,
          flexDirection: 'row',
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {segW > 0 && (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: pad,
              left: pad,
              bottom: pad,
              width: segW,
              borderRadius: radius.pill,
              backgroundColor: colors.surface,
              ...elevation.float,
              elevation: 2,
              shadowOpacity: 0.08,
            },
            thumb,
          ]}
        />
      )}
      {options.map((o) => {
        const active = o.value === value;
        const fg = active ? colors.text : colors.textMuted;
        return (
          <Tappable
            key={o.value}
            onPress={() => onChange(o.value)}
            disabled={disabled}
            scale={false}
            rippleColor="transparent"
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            {o.icon && <Icon icon={o.icon} size={16} color={fg} />}
            <FText variant="label" color={fg} numberOfLines={1}>
              {o.label}
            </FText>
          </Tappable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------- Switch

export function Switch({
  value,
  onChange,
  disabled,
  label,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  /** accessibility label */
  label?: string;
}): ReactNode {
  const { colors, motion } = useFern();
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.set(withSpring(value ? 1 : 0, motion.spring.snappy));
  }, [value, p, motion.spring.snappy]);
  const off = colors.borderStrong;
  const on = colors.primary;
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [off, on]) }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: 2 + p.value * 20 }] }));
  return (
    <Tappable
      onPress={() => onChange(!value)}
      disabled={disabled}
      scale={false}
      borderless
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <Animated.View style={[{ width: 48, height: 28, borderRadius: 14, justifyContent: 'center' }, track]}>
        <Animated.View
          style={[
            {
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: '#FFFFFF',
              elevation: 2,
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 2,
              shadowOffset: { width: 0, height: 1 },
            },
            thumb,
          ]}
        />
      </Animated.View>
    </Tappable>
  );
}

// ---------------------------------------------------------------- Checkbox / Radio

/** A checkbox. Without `onChange` it is display-only (inside a pressable checkbox row, e.g. the disclaimer). */
export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  label?: string;
  disabled?: boolean;
}): ReactNode {
  const { colors } = useFern();
  const box: ViewStyle = {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: checked ? 0 : 2,
    borderColor: colors.borderStrong,
    backgroundColor: checked ? colors.primary : 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: disabled ? 0.4 : 1,
  };
  const check = checked && <Icon icon={Icons.Check} size={16} color={colors.onPrimary} strokeWidth={3} />;
  if (!onChange) {
    return (
      <View style={box} importantForAccessibility="no-hide-descendants">
        {check}
      </View>
    );
  }
  return (
    <Tappable
      onPress={() => onChange(!checked)}
      disabled={disabled}
      borderless
      hitSlop={12}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={box}
    >
      {check}
    </Tappable>
  );
}

/** A radio dot. Without `onPress` it is display-only (inside a pressable row, e.g. `RadioRow`). */
export function Radio({
  selected,
  onPress,
  label,
}: {
  selected: boolean;
  onPress?: () => void;
  label?: string;
}): ReactNode {
  const { colors } = useFern();
  const ring: ViewStyle = {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: selected ? colors.primary : colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  };
  const dot = selected && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />;
  if (!onPress) {
    return (
      <View style={ring} importantForAccessibility="no-hide-descendants">
        {dot}
      </View>
    );
  }
  return (
    <Tappable
      onPress={onPress}
      borderless
      hitSlop={12}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={ring}
    >
      {dot}
    </Tappable>
  );
}

// ---------------------------------------------------------------- RadioRow

/** A single-choice row: the whole row selects, the radio dot sits on the right (sort orders, options). */
export function RadioRow({
  title,
  subtitle,
  icon,
  leading,
  selected,
  onPress,
  disabled,
  style,
}: {
  title: string;
  subtitle?: string | null;
  /** a plain icon in a neutral tile */
  icon?: FernIcon;
  leading?: ReactNode;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  return (
    <ListRow
      title={title}
      subtitle={subtitle}
      icon={icon}
      leading={leading}
      trailing={<Radio selected={selected} />}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={style}
    />
  );
}
