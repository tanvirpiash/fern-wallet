/**
 * androidx.compose.ui.platform / activity.compose equivalents.
 *
 *   LocalContext.current           -> LocalContext.current   (the app `Context`)
 *   LocalView.current              -> LocalView.current      (keyboard helpers: hideKeyboard(view), addKeyboardListener)
 *   LocalDensity.current           -> LocalDensity.current   (density, fontScale, toPx/toDp)
 *   LocalUriHandler.current.openUri(url)
 *   LocalConfiguration.current.screenWidthDp
 *   isSystemInDarkTheme()          -> isSystemInDarkTheme()
 *   BackHandler(enabled) { … }     -> BackHandler({ enabled, onBack: () => { … } })
 */
import { useEffect, useRef } from 'react';
import { BackHandler as RNBackHandler, Dimensions, Keyboard, Linking, PixelRatio, useColorScheme } from 'react-native';
import { appContext, type Context } from '@ivy/android/content/Context';
import { compositionLocalOf } from './runtime';

export const LocalContext = compositionLocalOf<Context>(() => appContext);

/** Stand-in for `android.view.View` as used by the legacy code (keyboard + haptics helpers). */
export interface RootView {
  hideKeyboard(): void;
  /** `addKeyboardListener { shown -> }`; returns a remover */
  addKeyboardListener(listener: (shown: boolean) => void): () => void;
  /** current IME height in dp */
  keyboardHeight(): number;
  performHapticFeedback(type?: number): void;
  readonly isInEditMode: boolean;
}

let keyboardHeightDp = 0;
Keyboard.addListener('keyboardDidShow', (e) => {
  keyboardHeightDp = e.endCoordinates.height;
});
Keyboard.addListener('keyboardDidHide', () => {
  keyboardHeightDp = 0;
});

export const rootView: RootView = {
  hideKeyboard: () => Keyboard.dismiss(),
  addKeyboardListener(listener) {
    const a = Keyboard.addListener('keyboardDidShow', () => listener(true));
    const b = Keyboard.addListener('keyboardDidHide', () => listener(false));
    return () => {
      a.remove();
      b.remove();
    };
  },
  keyboardHeight: () => keyboardHeightDp,
  performHapticFeedback: () => {
    void import('expo-haptics').then((h) => h.impactAsync(h.ImpactFeedbackStyle.Light)).catch(() => undefined);
  },
  isInEditMode: false,
};

export const LocalView = compositionLocalOf<RootView>(() => rootView);

export interface Density {
  readonly density: number;
  readonly fontScale: number;
  /** dp -> px */
  toPx(dp: number): number;
  /** px -> dp */
  toDp(px: number): number;
  roundToPx(dp: number): number;
}

export const density: Density = {
  get density() {
    return PixelRatio.get();
  },
  get fontScale() {
    return PixelRatio.getFontScale();
  },
  toPx: (dp) => dp * PixelRatio.get(),
  toDp: (px) => px / PixelRatio.get(),
  roundToPx: (dp) => Math.round(dp * PixelRatio.get()),
};

export const LocalDensity = compositionLocalOf<Density>(() => density);

export interface UriHandler {
  openUri(uri: string): void;
}

export const LocalUriHandler = compositionLocalOf<UriHandler>(() => ({
  openUri: (uri) => {
    void Linking.openURL(uri);
  },
}));

export interface Configuration {
  readonly screenWidthDp: number;
  readonly screenHeightDp: number;
}

export const LocalConfiguration = compositionLocalOf<Configuration>(() => ({
  get screenWidthDp() {
    return Dimensions.get('window').width;
  },
  get screenHeightDp() {
    return Dimensions.get('window').height;
  },
}));

export interface ClipboardManager {
  setText(text: string): void;
}

export const LocalClipboardManager = compositionLocalOf<ClipboardManager>(() => ({
  setText: (text) => {
    void import('expo-clipboard').then((c) => c.setStringAsync(text));
  },
}));

export const LocalHapticFeedback = compositionLocalOf(() => ({
  performHapticFeedback: (_type?: unknown) => rootView.performHapticFeedback(),
}));

export function isSystemInDarkTheme(): boolean {
  return useColorScheme() === 'dark';
}

/**
 * `BackHandler(enabled) { onBack() }` — the most recently mounted enabled handler wins, like Compose's
 * OnBackPressedDispatcher.
 */
export function BackHandler({ enabled = true, onBack }: { enabled?: boolean; onBack: () => void }): null {
  const ref = useRef(onBack);
  ref.current = onBack;
  useEffect(() => {
    if (!enabled) return;
    const sub = RNBackHandler.addEventListener('hardwareBackPress', () => {
      ref.current();
      return true;
    });
    return () => sub.remove();
  }, [enabled]);
  return null;
}
