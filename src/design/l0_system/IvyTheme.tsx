import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Theme } from '@ivy/base/legacy/Theme';
import { LocalView, isSystemInDarkTheme } from '@ivy/compose/platform';
import { composable, compositionLocalOf, CompositionLocalProvider, SideEffect } from '@ivy/compose/runtime';
import type { IvyDesign } from '@ivy/design/api/IvyDesign';
import { IvyMaterial3Theme } from '@ivy/design/system/IvyMaterial3Theme';
import { error } from '@ivy/kotlin/Kotlin';
import type { IvyColors } from './IvyColors';
import type { IvyShapes } from './IvyShapes';
import type { IvyTypography } from './IvyTypography';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const LocalIvyColors = compositionLocalOf<IvyColors>(() => error('No IvyColors'));

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const LocalIvyTypography = compositionLocalOf<IvyTypography>(() => error('No IvyTypography'));

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const LocalIvyShapes = compositionLocalOf<IvyShapes>(() => error('No IvyShapes'));

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `@Composable @ReadOnlyComposable` getters — read them during render only.
 */
export const UI = {
  get colors(): IvyColors {
    return LocalIvyColors.current;
  },

  get typo(): IvyTypography {
    return LocalIvyTypography.current;
  },

  get shapes(): IvyShapes {
    return LocalIvyShapes.current;
  },
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyTheme = composable(function IvyTheme({
  theme,
  design,
  isDarkTheme,
  children,
}: {
  theme: Theme;
  design: IvyDesign;
  isDarkTheme?: boolean;
  children?: ReactNode;
}) {
  // NOTE(port): `isDarkTheme: Boolean = isSystemInDarkTheme()` — hook always called (rules of hooks).
  const systemDark = isSystemInDarkTheme();
  const isDark = isDarkTheme ?? systemDark;
  const colors = design.colors(theme, isDark);
  const typography = design.typography();
  const shapes = design.shapes();

  return (
    <CompositionLocalProvider
      values={[
        LocalIvyColors.provides(colors),
        LocalIvyTypography.provides(typography),
        LocalIvyShapes.provides(shapes),
      ]}
    >
      <IvyThemeContent theme={theme} colors={colors}>
        {children}
      </IvyThemeContent>
    </CompositionLocalProvider>
  );
});

/** NOTE(port): the `CompositionLocalProvider` content lambda (it calls `SideEffect`). */
const IvyThemeContent = composable(function IvyThemeContent({
  theme,
  colors,
  children,
}: {
  theme: Theme;
  colors: IvyColors;
  children?: ReactNode;
}) {
  const view = LocalView.current;
  // NOTE(port): `if (!view.isInEditMode && view.context is Activity) SideEffect { … }` — the condition is
  // checked inside the effect (rules of hooks). `window.statusBarColor = Transparent` is the edge-to-edge
  // default in Expo; `isAppearanceLightStatusBars = colors.isLight` -> dark status bar icons on light themes.
  SideEffect(() => {
    if (!view.isInEditMode) {
      StatusBar.setStyle(colors.isLight ? 'dark' : 'light');
    }
  });

  return (
    <IvyMaterial3Theme dark={!colors.isLight} isTrueBlack={theme === Theme.AMOLED_DARK}>
      {children}
    </IvyMaterial3Theme>
  );
});
