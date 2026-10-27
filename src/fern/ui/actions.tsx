/**
 * Fern actions: Button, IconButton, Fab.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { FernIcon } from './icons';
import { FText, Icon, Tappable } from './primitives';
import { Spinner } from './spinner';
import { useFern } from './theme/FernTheme';
import type { FernColors } from './theme/tokens';

// ---------------------------------------------------------------- Button

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost' | 'danger';
export type ButtonSize = 's' | 'm' | 'l';

interface VariantColors {
  readonly bg: string;
  readonly fg: string;
  readonly border?: string;
}

function variantColors(colors: FernColors, v: ButtonVariant): VariantColors {
  switch (v) {
    case 'primary':
      return { bg: colors.primary, fg: colors.onPrimary };
    case 'secondary':
      return { bg: colors.surface, fg: colors.text, border: colors.borderStrong };
    case 'tonal':
      return { bg: colors.primarySoft, fg: colors.onPrimarySoft };
    case 'ghost':
      return { bg: 'transparent', fg: colors.primary };
    case 'danger':
      return { bg: colors.danger, fg: colors.onDanger };
  }
}

const HEIGHT: Record<ButtonSize, number> = { s: 36, m: 48, l: 56 };
const PAD: Record<ButtonSize, 'l' | 'xl' | 'xxl'> = { s: 'l', m: 'xl', l: 'xxl' };
const ICON: Record<ButtonSize, number> = { s: 16, m: 18, l: 20 };

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: FernIcon;
  iconRight?: FernIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'm',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth,
  style,
}: ButtonProps): ReactNode {
  const { colors, radius, space, touch } = useFern();
  const c = variantColors(colors, variant);
  const inactive = disabled || loading;
  // a small button is 36 dp tall: the touch target grows to 48 dp through vertical hit slop
  const slop = Math.max(0, (touch - HEIGHT[size]) / 2);
  return (
    <Tappable
      onPress={onPress}
      disabled={inactive}
      accessibilityLabel={label}
      hitSlop={slop > 0 ? { top: slop, bottom: slop } : undefined}
      rippleColor={variant === 'primary' || variant === 'danger' ? colors.rippleOnPrimary : undefined}
      style={[
        {
          // min: a large font scale makes the button taller instead of clipping its label
          minHeight: HEIGHT[size],
          paddingHorizontal: space[PAD[size]],
          borderRadius: radius.pill,
          backgroundColor: c.bg,
          borderWidth: c.border ? 1 : 0,
          borderColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.s,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <Spinner size="small" color={c.fg} />
      ) : (
        <>
          {icon && <Icon icon={icon} size={ICON[size]} color={c.fg} />}
          <FText
            variant={size === 's' ? 'label' : 'bodyStrong'}
            color={c.fg}
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {label}
          </FText>
          {iconRight && <Icon icon={iconRight} size={ICON[size]} color={c.fg} />}
        </>
      )}
    </Tappable>
  );
}

// ---------------------------------------------------------------- IconButton

export type IconButtonVariant = 'plain' | 'tonal' | 'filled' | 'outline';

export interface IconButtonProps {
  icon: FernIcon;
  /** accessibility label (required: the button has no text) */
  label: string;
  onPress: () => void;
  variant?: IconButtonVariant;
  size?: 36 | 40 | 48;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  size = 40,
  color,
  disabled,
  style,
}: IconButtonProps): ReactNode {
  const { colors, touch } = useFern();
  const bg = variant === 'tonal' ? colors.surfaceAlt : variant === 'filled' ? colors.primary : 'transparent';
  const fg = color ?? (variant === 'filled' ? colors.onPrimary : colors.text);
  const slop = Math.max(0, (touch - size) / 2);
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      hitSlop={slop}
      borderless={variant === 'plain'}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: bg,
          borderWidth: variant === 'outline' ? 1 : 0,
          borderColor: colors.borderStrong,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        },
        style,
      ]}
    >
      <Icon icon={icon} size={size >= 48 ? 22 : 20} color={fg} />
    </Tappable>
  );
}

// ---------------------------------------------------------------- Fab

export interface FabProps {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  /** show the label next to the icon (extended FAB) */
  extended?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Fab({ icon, label, onPress, onLongPress, extended, style }: FabProps): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  // The shadow sits on the filled pill itself: its outline (rounded background) shapes the shadow, and it scales with
  // the press. The outer view only takes the caller's layout `style`.
  return (
    <View style={style}>
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={label}
        rippleColor={colors.rippleOnPrimary}
        style={{
          height: 60,
          minWidth: 60,
          paddingHorizontal: extended ? space.xl : 0,
          borderRadius: radius.pill,
          backgroundColor: colors.primary,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.s,
          ...elevation.float,
        }}
      >
        <Icon icon={icon} size={24} color={colors.onPrimary} strokeWidth={2.4} />
        {extended && (
          <FText variant="bodyStrong" color={colors.onPrimary}>
            {label}
          </FText>
        )}
      </Tappable>
    </View>
  );
}
