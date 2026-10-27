/**
 * `MaterialHost`: Expo UI's `Host` with Material 3 colors made from the Fern palette (primary, containers, surfaces,
 * outline, error, inverse) and the app's light / dark mode, so every Compose view inside takes the app's colors by
 * default (the app's theme may differ from the system's). Use it for every Compose view.
 *
 * Expo UI's base palette follows the wallpaper (Material You, Android 12+): the roles Fern doesn't set came from it,
 * and `surfaceTint` blended it into elevated surfaces (the navigation bar, sheets, dialogs). The base palette is seeded
 * from Fern's primary instead, and the tint is off: Fern's surfaces show their own colors.
 */
import type { HostProps, MaterialColors } from '@expo/ui/jetpack-compose';
import type { ReactNode } from 'react';
import { composeViews } from './compose';
import { useFern } from './theme/FernTheme';
import type { FernColors } from './theme/tokens';

const materialPalettes = new WeakMap<FernColors, Partial<MaterialColors>>();

/** The Material 3 color roles of a Fern palette. */
export function materialColors(colors: FernColors): Partial<MaterialColors> {
  let roles = materialPalettes.get(colors);
  if (roles == null) {
    roles = {
      primary: colors.primary,
      onPrimary: colors.onPrimary,
      primaryContainer: colors.primarySoft,
      onPrimaryContainer: colors.onPrimarySoft,
      inversePrimary: colors.primarySoft,
      secondary: colors.primary,
      onSecondary: colors.onPrimary,
      secondaryContainer: colors.primarySoft,
      onSecondaryContainer: colors.onPrimarySoft,
      tertiary: colors.accent,
      tertiaryContainer: colors.accentSoft,
      onTertiaryContainer: colors.onAccentSoft,
      background: colors.bg,
      onBackground: colors.text,
      surface: colors.surface,
      onSurface: colors.text,
      surfaceVariant: colors.surfaceAlt,
      onSurfaceVariant: colors.textMuted,
      surfaceContainerLowest: colors.surface,
      surfaceContainerLow: colors.surface,
      surfaceContainer: colors.surfaceAlt,
      surfaceContainerHigh: colors.surfaceRaised,
      surfaceContainerHighest: colors.surfaceAlt,
      inverseSurface: colors.text,
      inverseOnSurface: colors.bg,
      error: colors.danger,
      onError: colors.onDanger,
      errorContainer: colors.dangerSoft,
      onErrorContainer: colors.danger,
      surfaceTint: '#00000000',
      outline: colors.borderStrong,
      outlineVariant: colors.border,
      scrim: colors.scrim,
    } as Partial<MaterialColors>;
    materialPalettes.set(colors, roles);
  }
  return roles;
}

export function MaterialHost(props: HostProps): ReactNode {
  const { colors, isDark } = useFern();
  const { Host } = composeViews();
  return (
    <Host
      colorScheme={isDark ? 'dark' : 'light'}
      seedColor={colors.primary}
      colorOverrides={materialColors(colors)}
      {...props}
    />
  );
}
