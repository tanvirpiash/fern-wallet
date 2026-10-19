import type { ReactNode } from 'react';
import {
  type ColorScheme,
  darkColorScheme,
  lightColorScheme,
  MaterialTheme,
  Shapes,
  Typography,
} from '@ivy/compose/material3';
import { isSystemInDarkTheme } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { Font, FontFamily, FontWeight, type TextStyle } from '@ivy/compose/text';
import { Color, RoundedCornerShape } from '@ivy/compose/ui/graphics';
import { IvyColors } from '@ivy/design/system/colors/IvyColors';
import { R } from '@ivy/R';

export const IvyMaterial3Theme = composable(function IvyMaterial3Theme({
  isTrueBlack,
  dark,
  children,
}: {
  isTrueBlack: boolean;
  dark?: boolean;
  children?: ReactNode;
}) {
  // NOTE(port): `dark: Boolean = isSystemInDarkTheme()` — the hook is always called to obey the rules of hooks.
  const systemDark = isSystemInDarkTheme();
  const isDark = dark ?? systemDark;
  return (
    <MaterialTheme
      colorScheme={isDark ? ivyDarkColorScheme(isTrueBlack) : ivyLightColorScheme()}
      typography={ivyTypography}
      shapes={ivyShapes}
    >
      {children}
    </MaterialTheme>
  );
});

// Raleway for headings and Open Sans for body text, matching the legacy design system
const Raleway = FontFamily(
  Font(R.font.raleway_regular, FontWeight.Normal),
  Font(R.font.raleway_medium, FontWeight.Medium),
  Font(R.font.raleway_semibold, FontWeight.SemiBold),
  Font(R.font.raleway_bold, FontWeight.Bold),
  Font(R.font.raleway_extrabold, FontWeight.ExtraBold),
  Font(R.font.raleway_black, FontWeight.Black),
);

const OpenSans = FontFamily(
  Font(R.font.opensans_regular, FontWeight.Normal),
  Font(R.font.opensans_regular, FontWeight.Medium),
  Font(R.font.opensans_semibold, FontWeight.SemiBold),
  Font(R.font.opensans_bold, FontWeight.Bold),
  Font(R.font.opensans_extrabold, FontWeight.ExtraBold),
);

const ivyTypography: Typography = (() => {
  const t = Typography();
  const heading = (self: TextStyle, weight: FontWeight) => self.copy({ fontFamily: Raleway, fontWeight: weight });
  const body = (self: TextStyle, weight: FontWeight = FontWeight.Normal) =>
    self.copy({ fontFamily: OpenSans, fontWeight: weight });

  return {
    ...t,
    displayLarge: heading(t.displayLarge, FontWeight.Black),
    displayMedium: heading(t.displayMedium, FontWeight.Black),
    displaySmall: heading(t.displaySmall, FontWeight.ExtraBold),
    headlineLarge: heading(t.headlineLarge, FontWeight.ExtraBold),
    headlineMedium: heading(t.headlineMedium, FontWeight.ExtraBold),
    headlineSmall: heading(t.headlineSmall, FontWeight.Bold),
    titleLarge: heading(t.titleLarge, FontWeight.ExtraBold),
    titleMedium: heading(t.titleMedium, FontWeight.Bold),
    titleSmall: heading(t.titleSmall, FontWeight.Bold),
    bodyLarge: body(t.bodyLarge),
    bodyMedium: body(t.bodyMedium),
    bodySmall: body(t.bodySmall),
    labelLarge: body(t.labelLarge, FontWeight.SemiBold),
    labelMedium: body(t.labelMedium, FontWeight.SemiBold),
    labelSmall: body(t.labelSmall, FontWeight.SemiBold),
  };
})();

const ivyShapes = Shapes({
  extraSmall: RoundedCornerShape(8),
  small: RoundedCornerShape(12),
  medium: RoundedCornerShape(16),
  large: RoundedCornerShape(24),
  extraLarge: RoundedCornerShape(32),
});

function ivyLightColorScheme(): ColorScheme {
  return lightColorScheme({
    primary: IvyColors.Purple.primary,
    onPrimary: IvyColors.White,
    primaryContainer: Color(0xFFE6E0FF),
    onPrimaryContainer: IvyColors.Purple.extraDark,
    inversePrimary: IvyColors.Purple.extraLight,
    secondary: IvyColors.Green.dark,
    onSecondary: IvyColors.White,
    secondaryContainer: Color(0xFFD3F5E8),
    onSecondaryContainer: IvyColors.Green.extraDark,
    tertiary: IvyColors.Blue.dark,
    onTertiary: IvyColors.White,
    tertiaryContainer: Color(0xFFDCEAFB),
    onTertiaryContainer: IvyColors.Blue.extraDark,

    error: IvyColors.Red.kindaDark,
    onError: IvyColors.White,
    errorContainer: Color(0xFFFFE0E0),
    onErrorContainer: IvyColors.Red.extraDark,

    background: IvyColors.White,
    onBackground: IvyColors.Black,
    surface: IvyColors.White,
    onSurface: IvyColors.Black,
    surfaceVariant: IvyColors.ExtraLightGray,
    onSurfaceVariant: Color(0xFF5E5E66),
    surfaceTint: IvyColors.Purple.primary,
    inverseSurface: IvyColors.DarkGray,
    inverseOnSurface: IvyColors.White,

    surfaceBright: IvyColors.White,
    surfaceDim: Color(0xFFDCDCE3),
    surfaceContainerLowest: Color(0xFFFFFFFF),
    surfaceContainerLow: Color(0xFFF4F4F8),
    surfaceContainer: Color(0xFFEFEFF4),
    surfaceContainerHigh: Color(0xFFE9E9EF),
    surfaceContainerHighest: Color(0xFFE3E3EA),

    outline: IvyColors.Gray,
    outlineVariant: IvyColors.LightGray,
    scrim: IvyColors.TrueBlack,
  });
}

function ivyDarkColorScheme(isTrueBlack: boolean): ColorScheme {
  const background = isTrueBlack ? IvyColors.TrueBlack : IvyColors.Black;
  return darkColorScheme({
    primary: IvyColors.Purple.light,
    onPrimary: IvyColors.Purple.extraDark,
    primaryContainer: IvyColors.Purple.dark,
    onPrimaryContainer: Color(0xFFE6E0FF),
    inversePrimary: IvyColors.Purple.primary,
    secondary: IvyColors.Green.light,
    onSecondary: IvyColors.Green.extraDark,
    secondaryContainer: IvyColors.Green.extraDark,
    onSecondaryContainer: IvyColors.Green.extraLight,
    tertiary: IvyColors.Blue.light,
    onTertiary: IvyColors.Blue.extraDark,
    tertiaryContainer: IvyColors.Blue.extraDark,
    onTertiaryContainer: IvyColors.Blue.extraLight,

    error: IvyColors.Red.kindaLight,
    onError: IvyColors.Red.extraDark,
    errorContainer: IvyColors.Red.extraDark,
    onErrorContainer: IvyColors.Red.extraLight,

    background: background,
    onBackground: IvyColors.White,
    surface: background,
    onSurface: IvyColors.White,
    surfaceVariant: IvyColors.ExtraDarkGray,
    onSurfaceVariant: Color(0xFFB4B4BE),
    surfaceTint: IvyColors.Purple.light,
    inverseSurface: IvyColors.ExtraLightGray,
    inverseOnSurface: background,

    surfaceBright: Color(0xFF2E2E33),
    surfaceDim: background,
    surfaceContainerLowest: isTrueBlack ? IvyColors.TrueBlack : Color(0xFF050506),
    surfaceContainerLow: isTrueBlack ? Color(0xFF0E0E10) : Color(0xFF141417),
    surfaceContainer: isTrueBlack ? Color(0xFF141417) : Color(0xFF1A1A1E),
    surfaceContainerHigh: isTrueBlack ? Color(0xFF1C1C1F) : Color(0xFF222226),
    surfaceContainerHighest: isTrueBlack ? Color(0xFF26262A) : Color(0xFF2C2C31),

    outline: Color(0xFF8A8A94),
    outlineVariant: IvyColors.DarkGray,
    scrim: IvyColors.TrueBlack,
  });
}
