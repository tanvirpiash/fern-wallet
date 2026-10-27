/**
 * Fern selection controls: Chip, Segmented, Switch, Checkbox, Radio, RadioRow, SwitchRow.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { ListRow } from './lists';
import { composeModifiers, composeTextStyle, composeViews } from './compose';
import { GlyphView } from './glyphView';
import { argbToHex, Tappable, useOutsideTappable } from './primitives';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- Chip

/** Material 3's chip shape (8 dp corners), for a chip that is only a label. */
const CHIP_CORNERS = { topStart: 8, topEnd: 8, bottomStart: 8, bottomEnd: 8 } as const;

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** a leading icon, or a color dot (ARGB or hex: the account's / category's color) */
  icon?: FernIcon;
  dot?: number | string;
  /** the dot's diameter (dp, default 10) */
  dotSize?: number;
  /** small × to remove (filter chips) */
  onRemove?: () => void;
  /** a small ✎ that edits the item (tags) */
  onEdit?: () => void;
  /** screen-reader label when it differs from the visible `label` (default: `label`) */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Material 3's chips (Expo UI, Compose): a filter chip when it can be selected (a check replaces the icon while
 * selected), an assist chip otherwise; the label in Manrope on one line (ends in "…"); a trailing × removes, ✎ edits.
 * Compose chips take no long press: actions on the item are trailing buttons.
 */
export function Chip({
  label,
  selected,
  onPress,
  icon,
  dot,
  dotSize = 10,
  onRemove,
  onEdit,
  accessibilityLabel,
  style,
}: ChipProps): ReactNode {
  useOutsideTappable('Chip', onPress != null || onRemove != null || onEdit != null);
  const { colors, type } = useFern();
  const views = composeViews();
  const { background, clip, clickable, height, padding, semantics, size, Shapes } = composeModifiers();
  const fg = selected ? colors.onPrimarySoft : colors.text;
  const text = (
    <views.Text maxLines={1} overflow="ellipsis" style={composeTextStyle(type.label)}>
      {label}
    </views.Text>
  );
  const lead =
    dot != null ? (
      <views.Box
        modifiers={[
          size(dotSize, dotSize),
          clip(Shapes.Circle),
          background(typeof dot === 'number' ? argbToHex(dot) : dot),
        ]}
      />
    ) : icon ? (
      <GlyphView icon={selected ? Icons.Check : icon} size={16} color={fg} />
    ) : null;
  const trailing = (action: () => void, glyph: FernIcon, name: string) => (
    <views.Box
      modifiers={[size(24, 24), clickable(action), semantics({ contentDescription: `${name} ${label}` })]}
      contentAlignment="center"
    >
      <GlyphView icon={glyph} size={14} color={fg} />
    </views.Box>
  );
  const description = [semantics({ contentDescription: accessibilityLabel ?? label })];
  return (
    <View style={[{ maxWidth: '100%', alignSelf: 'flex-start' }, style]}>
      <MaterialHost matchContents>
        {onPress == null && onRemove == null ? (
          // a label, not a button: Compose chips are always clickable (they ripple and read as a button)
          <views.Surface
            color="transparent"
            contentColor={fg}
            shape={views.Shape.RoundedCorner({ cornerRadii: CHIP_CORNERS })}
            border={{ width: 1, color: colors.border }}
            modifiers={description}
          >
            <views.Row
              verticalAlignment="center"
              horizontalArrangement={{ spacedBy: 8 }}
              modifiers={[height(32), padding(lead != null ? 8 : 16, 0, 16, 0)]}
            >
              {lead}
              {text}
            </views.Row>
          </views.Surface>
        ) : onPress != null ? (
          <views.FilterChip selected={!!selected} onClick={onPress} modifiers={description}>
            <views.FilterChip.Label>{text}</views.FilterChip.Label>
            {lead != null && <views.FilterChip.LeadingIcon>{lead}</views.FilterChip.LeadingIcon>}
            {(onRemove != null || onEdit != null) && (
              <views.FilterChip.TrailingIcon>
                {onEdit != null ? trailing(onEdit, Icons.Edit, 'Edit') : trailing(onRemove!, Icons.Close, 'Remove')}
              </views.FilterChip.TrailingIcon>
            )}
          </views.FilterChip>
        ) : (
          <views.AssistChip modifiers={description}>
            <views.AssistChip.Label>{text}</views.AssistChip.Label>
            {lead != null && <views.AssistChip.LeadingIcon>{lead}</views.AssistChip.LeadingIcon>}
            {onRemove != null && (
              <views.AssistChip.TrailingIcon>{trailing(onRemove, Icons.Close, 'Remove')}</views.AssistChip.TrailingIcon>
            )}
          </views.AssistChip>
        )}
      </MaterialHost>
    </View>
  );
}

// ---------------------------------------------------------------- Segmented

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly icon?: FernIcon;
}

/** Material 3's single-choice segmented buttons (Expo UI, Compose); labels in Manrope (Material shows no icons here). */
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
  useOutsideTappable('Segmented');
  const { type } = useFern();
  const views = composeViews();
  return (
    <View style={style}>
      <MaterialHost matchContents={{ vertical: true }}>
        <views.SingleChoiceSegmentedButtonRow modifiers={[composeModifiers().fillMaxWidth()]}>
          {options.map((o) => (
            <views.SegmentedButton
              key={o.value}
              selected={o.value === value}
              onClick={() => onChange(o.value)}
              enabled={!disabled}
            >
              <views.SegmentedButton.Label>
                <views.Text maxLines={1} overflow="ellipsis" style={composeTextStyle(type.label)}>
                  {o.label}
                </views.Text>
              </views.SegmentedButton.Label>
            </views.SegmentedButton>
          ))}
        </views.SingleChoiceSegmentedButtonRow>
      </MaterialHost>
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
  const { Checkbox: MaterialCheckbox } = composeViews();
  // Material 3's checkbox, shown only: the touch, the role and the label stay here (or on the row)
  const check = (
    <MaterialHost matchContents>
      <MaterialCheckbox value={checked} enabled={!disabled} />
    </MaterialHost>
  );
  if (!onChange) {
    return (
      <View collapsable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants">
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
    >
      <View pointerEvents="none">{check}</View>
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
  const { RadioButton } = composeViews();
  // Material 3's radio button, shown only: the touch, the role and the label stay here (or on the row)
  const dot = (
    <MaterialHost matchContents>
      <RadioButton selected={selected} />
    </MaterialHost>
  );
  if (!onPress) {
    return (
      <View collapsable={false} pointerEvents="none" importantForAccessibility="no-hide-descendants">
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
    >
      <View pointerEvents="none">{dot}</View>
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
