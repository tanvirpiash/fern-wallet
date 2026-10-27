/**
 * Expo UI's Jetpack Compose views (`@expo/ui/jetpack-compose`): Material 3 switches, loading indicators, snackbars,
 * dialogs, bottom sheets and pickers, drawn natively. Loaded the first time a component needs them, not when the app
 * starts (the package's index brings in every component). Metro bundles each `require`d module; `require` runs it
 * on the first call (tests: static imports through the stubs, vitest.config.mts).
 */
import type { useNativeState } from '@expo/ui/jetpack-compose';

type Compose = typeof import('@expo/ui/jetpack-compose');
type ComposeModifiers = typeof import('@expo/ui/jetpack-compose/modifiers');

let views: Compose | null = null;
let modifiers: ComposeModifiers | null = null;

export function composeViews(): Compose {
  return (views ??= require('@expo/ui/jetpack-compose') as Compose);
}

export function composeModifiers(): ComposeModifiers {
  return (modifiers ??= require('@expo/ui/jetpack-compose/modifiers') as ComposeModifiers);
}

/** A Fern type style for a Compose `Text` (Manrope by name: Compose resolves it through React Native's font manager). */
export function composeTextStyle(style: {
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
}): { fontFamily?: string; fontSize?: number; lineHeight?: number; letterSpacing?: number } {
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
  };
}

/** Native state for a Compose view (Expo UI's `ObservableState`, e.g. a text field's text). */
export type NativeState<T> = ReturnType<typeof useNativeState<T>>;

/** Expo UI's `useNativeState` (native state for Compose views): the same hook every render. */
export function useComposeState<T>(initial: T): NativeState<T> {
  return composeViews().useNativeState(initial);
}
