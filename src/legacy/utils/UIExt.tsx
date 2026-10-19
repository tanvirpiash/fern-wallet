import { setStatusBarStyle } from 'expo-status-bar';
import { PixelRatio } from 'react-native';
import type { Context } from '@ivy/android/content/Context';
import { LocalView, type RootView } from '@ivy/compose/platform';
import { mutableStateOf, remember, type State } from '@ivy/compose/runtime';
import { Color, type ComposeColor } from '@ivy/compose/ui/graphics';
import { roundToInt } from '@ivy/kotlin/math';
import { onScreenStart } from './ComposeExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function keyboardVisibleState(): State<boolean> {
  const rootView = LocalView.current;

  const keyboardVisible = remember(() => mutableStateOf(false));

  onScreenStart(() => {
    addKeyboardListener(rootView, (it) => {
      keyboardVisible.value = it;
    });
  });

  return keyboardVisible;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `View.doOnLayout` + `OnGlobalLayoutListener` -> the runtime `RootView` keyboard events. Like Kotlin,
 * the listener is never removed.
 */
export function addKeyboardListener(self: RootView, keyboardCallback: (visible: boolean) => void): void {
  // get init state of keyboard
  let keyboardVisible = isKeyboardOpen(self);

  // callback as soon as the layout is set with whether the keyboard is open or not
  keyboardCallback(keyboardVisible);

  // whenever the layout resizes/changes, callback with the state of the keyboard.
  self.addKeyboardListener((shown) => {
    const keyboardUpdateCheck = shown;
    // since the observer is hit quite often, only callback when there is a change.
    if (keyboardUpdateCheck !== keyboardVisible) {
      keyboardCallback(keyboardUpdateCheck);
      keyboardVisible = keyboardUpdateCheck;
    }
  });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function isKeyboardOpen(rootView: RootView): boolean {
  try {
    return rootView.keyboardHeight() > 0;
  } catch (e) {
    console.error(e);
    return false;
  }
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): the `Float` overload. `densityDpi / DENSITY_DEFAULT` is the screen density (`PixelRatio.get()`).
 * Kotlin's `Int` overload (rounded) is `convertDpToPixelInt` — JS can't tell `2` from `2f` at runtime.
 */
export function convertDpToPixel(_context: Context, dp: number): number {
  return dp * PixelRatio.get();
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 — Kotlin `convertDpToPixel(context, dp: Int): Int` */
export function convertDpToPixelInt(context: Context, dp: number): number {
  return roundToInt(convertDpToPixel(context, dp));
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `@Composable setStatusBarDarkTextCompat(darkText)` and `setStatusBarDarkTextCompat(view, darkText)`
 * are one function: with one argument it reads `LocalView.current` (call during render).
 */
export function setStatusBarDarkTextCompat(darkText: boolean): void;
/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function setStatusBarDarkTextCompat(view: RootView, darkText: boolean): void;
export function setStatusBarDarkTextCompat(a: boolean | RootView, b?: boolean): void {
  if (typeof a === 'boolean') {
    setStatusBarDarkTextCompat(LocalView.current, a);
    return;
  }
  // NOTE(port): both the API 30+ (`WindowInsetsController`) and the legacy (`systemUiVisibility`) branches
  // become expo-status-bar's style.
  setStatusBarDarkText(a, b ?? false);
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `WindowInsetsController.setStatusBarDarkText` -> expo-status-bar (`'dark'` = dark text).
 */
export function setStatusBarDarkText(_self: unknown, darkText: boolean): void {
  setStatusBarStyle(darkText ? 'dark' : 'light');
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `Window.decorView.systemUiVisibility` -> expo-status-bar (`'dark'` = dark text).
 */
export function setStatusBarDarkTextOld(_window: unknown, darkText: boolean): void {
  setStatusBarStyle(darkText ? 'dark' : 'light');
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): the `Float` / `Double` overloads. Kotlin's `lerp(start: Int, end: Int, fraction): Int` (rounded)
 * is `lerpInt` — JS can't tell `40` from `40f` at runtime.
 */
export function lerp(start: number, end: number, fraction: number): number {
  return start + fraction * (end - start);
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 — Kotlin `lerp(start: Int, end: Int, fraction: Float): Int` */
export function lerpInt(start: number, end: number, fraction: number): number {
  return roundToInt(start + fraction * (end - start));
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `ArgbEvaluator().evaluate(...)` inlined (Android 8+ implementation: interpolates in linear space).
 */
export function colorLerp(start: ComposeColor, end: ComposeColor, fraction: number): ComposeColor {
  return Color(argbEvaluate(fraction, start.toArgb(), end.toArgb()));
}

/** `android.animation.ArgbEvaluator.evaluate(fraction, startValue, endValue)` */
function argbEvaluate(fraction: number, startInt: number, endInt: number): number {
  const startA = ((startInt >> 24) & 0xff) / 255.0;
  let startR = ((startInt >> 16) & 0xff) / 255.0;
  let startG = ((startInt >> 8) & 0xff) / 255.0;
  let startB = (startInt & 0xff) / 255.0;

  const endA = ((endInt >> 24) & 0xff) / 255.0;
  let endR = ((endInt >> 16) & 0xff) / 255.0;
  let endG = ((endInt >> 8) & 0xff) / 255.0;
  let endB = (endInt & 0xff) / 255.0;

  // convert from sRGB to linear
  startR = Math.pow(startR, 2.2);
  startG = Math.pow(startG, 2.2);
  startB = Math.pow(startB, 2.2);

  endR = Math.pow(endR, 2.2);
  endG = Math.pow(endG, 2.2);
  endB = Math.pow(endB, 2.2);

  // compute the interpolated color in linear space
  let a = startA + fraction * (endA - startA);
  let r = startR + fraction * (endR - startR);
  let g = startG + fraction * (endG - startG);
  let b = startB + fraction * (endB - startB);

  // convert back to sRGB in the [0..255] range
  a = a * 255.0;
  r = Math.pow(r, 1.0 / 2.2) * 255.0;
  g = Math.pow(g, 1.0 / 2.2) * 255.0;
  b = Math.pow(b, 1.0 / 2.2) * 255.0;

  return (Math.round(a) << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function hideKeyboard(view: RootView): void {
  try {
    view.hideKeyboard();
  } catch {
    // ignore
  }
}
