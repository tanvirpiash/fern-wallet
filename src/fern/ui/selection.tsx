/**
 * Fern selection controls: Chip, Segmented, Switch, Checkbox, Radio, RadioRow, SwitchRow.
 */
import { useEffect, useState, type ReactNode, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { ListRow } from './lists';
import { composeViews } from './compose';
import { FText, Icon, Tappable } from './primitives';
import { MaterialHost } from './materialHost';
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
  /** screen-reader label when it differs from the visible `label` (default: `label`) */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const CHIP_HEIGHT = 36;

/** 36 dp tall pill; the touch target is 48 dp (vertical hit slop). */
export function Chip({
  label,
  selected,
  onPress,
  onLongPress,
  icon,
  leading,
  onRemove,
  accessibilityLabel,
  style,
}: ChipProps): ReactNode {
  const { colors, radius, space, touch } = useFern();
  const fg = selected ? colors.onPrimarySoft : colors.text;
  const slop = (touch - CHIP_HEIGHT) / 2;
  // the × is 14 dp + padding: its touch target is 48 dp tall too
  const removeSlop = (touch - (14 + space.xs * 2)) / 2;
  return (
    <Tappable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      hitSlop={{ top: slop, bottom: slop }}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[
        {
          // grows with a large font scale instead of clipping its label
          minHeight: CHIP_HEIGHT,
          paddingLeft: icon || leading ? space.m : space.l,
          paddingRight: onRemove ? space.xs : space.l,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.s,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderWidth: 1,
          borderColor: selected ? colors.primarySoft : colors.border,
          // a long label (a 100-character tag or title, no spaces) ends in "…" instead of running off the screen
          maxWidth: '100%',
        },
        style,
      ]}
    >
      {leading}
      {icon && <Icon icon={selected ? Icons.Check : icon} size={16} color={fg} />}
      <FText variant="label" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </FText>
      {onRemove && (
        <Tappable
          onPress={onRemove}
          borderless
          hitSlop={{ top: removeSlop, bottom: removeSlop, left: space.xs, right: space.m }}
          accessibilityLabel={`Remove ${label}`}
          style={{ padding: space.xs }}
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
  const { colors, radius, space, motion, touch } = useFern();
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const pad = space.xs;
  const segW = width > 0 ? (width - pad * 2) / options.length : 0;
  const x = useSharedValue(0);
  // the first measured position is set, not animated (the thumb slid in from the left on every mount); a later
  // choice or width change springs
  const placed = useRef(false);
  useEffect(() => {
    if (segW === 0) return;
    if (placed.current) {
      x.set(withSpring(index * segW, motion.spring.snappy));
    } else {
      x.set(index * segW);
      placed.current = true;
    }
  }, [index, segW, x, motion.spring.snappy]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        {
          height: touch,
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
              // flat with a hairline (no shadow: only floating things cast one)
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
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
            hitSlop={{ top: pad, bottom: pad }}
            rippleColor="transparent"
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: active }}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s }}
          >
            {o.icon && <Icon icon={o.icon} size={16} color={fg} />}
            <FText variant="label" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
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
  display,
}: {
  value: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  /** accessibility label */
  label?: string;
  /**
   * Only shows the value: inside a row that is the switch itself (`SwitchRow`), so the setting is one element for a
   * screen reader, not two (like `Radio` in `RadioRow`).
   */
  display?: boolean;
}): ReactNode {
  const { colors } = useFern();
  const { Switch: MaterialSwitch } = composeViews();
  // Material 3's switch (Expo UI, Compose), shown only: the touch, the role and the label stay on this component
  // (or on the row), so screen readers read the setting as before
  const knob = (
    <MaterialHost matchContents>
      <MaterialSwitch
        value={value}
        colors={{
          checkedTrackColor: colors.primary,
          checkedBorderColor: colors.primary,
          checkedThumbColor: colors.knob,
          checkedIconColor: colors.primary,
          uncheckedTrackColor: colors.surfaceAlt,
          uncheckedBorderColor: colors.borderStrong,
          uncheckedThumbColor: colors.borderStrong,
          uncheckedIconColor: colors.surfaceAlt,
        }}
      />
    </MaterialHost>
  );
  if (display) {
    return (
      <View
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={{ opacity: disabled ? 0.4 : 1 }}
      >
        {knob}
      </View>
    );
  }
  return (
    <Tappable
      onPress={() => onChange?.(!value)}
      disabled={disabled}
      scale={false}
      borderless
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      {knob}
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
  const { colors, radius } = useFern();
  const box: ViewStyle = {
    width: 24,
    height: 24,
    borderRadius: radius.xs,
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
      <View collapsable={false} style={box} importantForAccessibility="no-hide-descendants">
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
  const { colors, radius } = useFern();
  const ring: ViewStyle = {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: selected ? colors.primary : colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  };
  const dot = selected && (
    <View style={{ width: 12, height: 12, borderRadius: radius.pill, backgroundColor: colors.primary }} />
  );
  if (!onPress) {
    return (
      <View collapsable={false} style={ring} importantForAccessibility="no-hide-descendants">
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

// ---------------------------------------------------------------- SwitchRow

/**
 * An on/off option row: icon tile (or `leading`), a title that may wrap (`titleLines`, default 2), subtitle and a
 * `Switch` on the right. The whole row toggles (a11y role `switch`, `checked`). Same paddings as `ListRow`.
 */
export function SwitchRow({
  title,
  subtitle,
  icon,
  leading,
  value,
  onChange,
  disabled,
  titleLines = 2,
  style,
}: {
  title: string;
  subtitle?: string | null;
  /** a plain icon in a neutral tile */
  icon?: FernIcon;
  leading?: ReactNode;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  titleLines?: number;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  return (
    <ListRow
      title={title}
      titleLines={titleLines}
      subtitle={subtitle}
      icon={icon}
      leading={leading}
      trailing={<Switch value={value} disabled={disabled} display />}
      onPress={() => onChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={style}
    />
  );
}
