/**
 * Fern actions: Button, IconButton, Fab — Material 3's (Expo UI, Compose) in the app's colors.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { composeModifiers, composeTextStyle, composeViews } from './compose';
import type { FernIcon } from './icons';
import { GlyphView } from './glyphView';
import { MaterialHost } from './materialHost';
import { useOutsideTappable } from './primitives';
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

/**
 * Material 3's buttons (Expo UI, Compose): primary = filled, secondary = outlined, tonal = filled tonal, ghost = text,
 * danger = filled in `danger`. Fern sizes (36 / 48 / 56 dp, at least; Material keeps a 48 dp touch target), the label
 * in Manrope on one line (ends in "…"), Lucide icons.
 */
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
  useOutsideTappable('Button');
  const { colors, space, type } = useFern();
  const c = variantColors(colors, variant);
  const views = composeViews();
  const { defaultMinSize, fillMaxWidth, size: sized } = composeModifiers();
  const Kind =
    variant === 'secondary'
      ? views.OutlinedButton
      : variant === 'tonal'
        ? views.FilledTonalButton
        : variant === 'ghost'
          ? views.TextButton
          : views.Button;
  const pad = space[PAD[size]];
  return (
    <View style={[{ alignSelf: fullWidth ? 'stretch' : 'flex-start' }, style]}>
      <MaterialHost matchContents={fullWidth ? { vertical: true } : true}>
        <Kind
          onClick={onPress}
          enabled={!disabled && !loading}
          colors={
            variant === 'secondary' || variant === 'ghost'
              ? { contentColor: c.fg }
              : { containerColor: c.bg, contentColor: c.fg }
          }
          contentPadding={{ start: pad, end: pad, top: 0, bottom: 0 }}
          modifiers={[
            defaultMinSize({ minHeight: HEIGHT[size] }),
            ...(fullWidth ? [fillMaxWidth()] : []),
            composeModifiers().semantics({ contentDescription: label }),
          ]}
        >
          {loading ? (
            <views.LoadingIndicator color={c.fg} modifiers={[sized(ICON[size] + 4, ICON[size] + 4)]} />
          ) : (
            <>
              {icon && <GlyphView icon={icon} size={ICON[size]} color={c.fg} gap={space.s} />}
              <views.Text
                maxLines={1}
                overflow="ellipsis"
                style={composeTextStyle(size === 's' ? type.label : type.bodyStrong)}
              >
                {label}
              </views.Text>
              {iconRight && <views.Spacer modifiers={[composeModifiers().width(space.s)]} />}
              {iconRight && <GlyphView icon={iconRight} size={ICON[size]} color={c.fg} />}
            </>
          )}
        </Kind>
      </MaterialHost>
    </View>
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

/** The minimum touch target (dp). */
const TOUCH = 48;

/** Material 3's icon buttons (Expo UI, Compose): plain, filled tonal, filled, outlined; a Lucide glyph; `label` is read. */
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
  useOutsideTappable('IconButton');
  const { colors } = useFern();
  const views = composeViews();
  const { semantics, size: sized } = composeModifiers();
  const Kind =
    variant === 'tonal'
      ? views.FilledTonalIconButton
      : variant === 'filled'
        ? views.FilledIconButton
        : variant === 'outline'
          ? views.OutlinedIconButton
          : views.IconButton;
  const fg = color ?? (variant === 'filled' ? colors.onPrimary : colors.text);
  // The touch target is 48 dp at every size: Android hands a view only the touches inside its bounds, so the host is
  // 48 dp (the button centered in it) and gives the extra back to the layout, which sees `size`.
  const outset = (TOUCH - size) / 2;
  return (
    <View style={style}>
      <View style={{ margin: -outset }}>
        <MaterialHost matchContents>
          <views.Box modifiers={[sized(TOUCH, TOUCH)]} contentAlignment="center">
            <Kind
              onClick={onPress}
              enabled={!disabled}
              colors={{ contentColor: fg }}
              modifiers={[sized(size, size), semantics({ contentDescription: label })]}
            >
              <GlyphView icon={icon} size={size >= 48 ? 22 : 20} color={fg} />
            </Kind>
          </views.Box>
        </MaterialHost>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------- Fab

export interface FabProps {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  /** show the label next to the icon (extended FAB) */
  extended?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Material 3's floating action button (Expo UI, Compose; extended: with its label), in the primary color. */
export function Fab({ icon, label, onPress, extended, style }: FabProps): ReactNode {
  useOutsideTappable('Fab');
  const { colors, type } = useFern();
  const views = composeViews();
  const description = [composeModifiers().semantics({ contentDescription: label })];
  const glyph = <GlyphView icon={icon} size={24} color={colors.onPrimary} />;
  return (
    <View style={style}>
      <MaterialHost matchContents>
        {extended ? (
          <views.ExtendedFloatingActionButton onClick={onPress} containerColor={colors.primary} modifiers={description}>
            <views.ExtendedFloatingActionButton.Icon>{glyph}</views.ExtendedFloatingActionButton.Icon>
            <views.ExtendedFloatingActionButton.Text>
              <views.Text color={colors.onPrimary} style={composeTextStyle(type.bodyStrong)}>
                {label}
              </views.Text>
            </views.ExtendedFloatingActionButton.Text>
          </views.ExtendedFloatingActionButton>
        ) : (
          <views.FloatingActionButton onClick={onPress} containerColor={colors.primary} modifiers={description}>
            <views.FloatingActionButton.Icon>{glyph}</views.FloatingActionButton.Icon>
          </views.FloatingActionButton>
        )}
      </MaterialHost>
    </View>
  );
}
