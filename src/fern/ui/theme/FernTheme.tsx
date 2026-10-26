/**
 * Fern theme provider. The app root wraps everything in `<FernThemeProvider mode={…}>`; components read the
 * resolved theme with `useFern()` (allowed anywhere during render, it's React `use()`).
 *
 *   const { colors, type, space } = useFern();
 */
import { createContext, use, useMemo, type ReactNode } from 'react';
import { Theme } from '@fern/features/settings/data/settings';
import {
  elevation,
  fontFamily,
  motion,
  palettes,
  radius,
  space,
  touch,
  type,
  type FernColors,
  type FernMode,
} from './tokens';

export interface FernTheme {
  readonly mode: FernMode;
  readonly isDark: boolean;
  readonly colors: FernColors;
  readonly type: typeof type;
  readonly fontFamily: typeof fontFamily;
  readonly space: typeof space;
  readonly radius: typeof radius;
  readonly elevation: typeof elevation;
  readonly motion: typeof motion;
  readonly touch: number;
}

export function fernTheme(mode: FernMode): FernTheme {
  return {
    mode,
    isDark: mode !== 'light',
    colors: palettes[mode],
    type,
    fontFamily,
    space,
    radius,
    elevation,
    motion,
    touch,
  };
}

const themes: Readonly<Record<FernMode, FernTheme>> = {
  light: fernTheme('light'),
  dark: fernTheme('dark'),
  amoled: fernTheme('amoled'),
};

const FernThemeContext = createContext<FernTheme>(themes.light);

/** The app's persisted `Theme` setting + the system scheme → the Fern mode (AUTO follows the system). */
export function fernModeOf(theme: Theme | null, systemDark: boolean): FernMode {
  switch (theme) {
    case Theme.LIGHT:
      return 'light';
    case Theme.DARK:
      return 'dark';
    case Theme.AMOLED_DARK:
      return 'amoled';
    default:
      return systemDark ? 'dark' : 'light';
  }
}

export function FernThemeProvider({ mode, children }: { mode: FernMode; children?: ReactNode }): ReactNode {
  const value = useMemo(() => themes[mode], [mode]);
  return <FernThemeContext value={value}>{children}</FernThemeContext>;
}

export function useFern(): FernTheme {
  return use(FernThemeContext);
}
