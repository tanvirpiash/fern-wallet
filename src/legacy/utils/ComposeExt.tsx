/**
 * NOTE(port): `fun Modifier.consumeClicks/clickableNoIndication/drawColoredShadow` are added to
 * `ModifierImpl.prototype` (PORTING.md "Prototype-augmented extensions"). Callers must
 * `import '@ivy/legacy/utils/ComposeExt';`.
 */
import { PixelRatio } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalDensity, LocalView, type Density, type UriHandler } from '@ivy/compose/platform';
import { DisposableEffect, remember, rememberUpdatedState } from '@ivy/compose/runtime';
import { TextFieldValue, TextRange } from '@ivy/compose/textinput';
import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import { RoundedCornerShape, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';

/**
 * NOTE(port): `androidx.compose.foundation.interaction.MutableInteractionSource` isn't in the Compose runtime;
 * indication/ripple state isn't modelled, so it's an opaque token here. (It lived in the legacy
 * `@ivy/design/utils/Compose`, deleted with the legacy UI in iteration 6.)
 */
export interface MutableInteractionSource {
  readonly __interactionSource?: never;
}

/** NOTE(port): `androidx.core.graphics.Insets` stand-in, px values (was in the deleted legacy `@ivy/design/utils/Insets`). */
export interface Insets {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** NOTE(port): the `WindowInsetsCompat.Type` values the app uses. */
export type WindowInsetsType = 'statusBars' | 'navigationBars' | 'ime';

/** NOTE(port): `androidx.core.view.WindowInsetsCompat` stand-in. */
export interface WindowInsetsCompat {
  getInsets(type: WindowInsetsType): Insets;
  isVisible(type: WindowInsetsType): boolean;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): a hook (uses `useSafeAreaInsets`). `WindowInsetsCompat`/`Insets` are the stand-ins above
 * (system bars from react-native-safe-area-context, IME from the keyboard height);
 * values are in px like Android.
 */
export function windowInsets(): WindowInsetsCompat {
  const rootView = LocalView.current;
  const safe = useSafeAreaInsets();
  const px = (dp: number) => Math.round(dp * PixelRatio.get());
  return {
    getInsets(type: WindowInsetsType): Insets {
      switch (type) {
        case 'statusBars':
          return { left: 0, top: px(safe.top), right: 0, bottom: 0 };
        case 'navigationBars':
          return { left: px(safe.left), top: 0, right: px(safe.right), bottom: px(safe.bottom) };
        case 'ime':
          return { left: 0, top: 0, right: 0, bottom: px(rootView.keyboardHeight()) };
      }
    },
    isVisible(type: WindowInsetsType): boolean {
      switch (type) {
        case 'ime':
          return rootView.keyboardHeight() > 0;
        default:
          return true;
      }
    },
  };
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function statusBarInset(): number {
  const windowInsets_ = windowInsets();
  return windowInsets_.getInsets('statusBars').top;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function navigationBarInset(): number {
  return navigationBarInsets().bottom;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function navigationBarInsets(): Insets {
  const windowInsets_ = windowInsets();
  return windowInsets_.getInsets('navigationBars');
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function keyboardOnlyWindowInsets(): Insets {
  const windowInsets_ = windowInsets();
  return windowInsets_.getInsets('ime');
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `@Composable Density.() -> T` -> `(density) => T`; call during render.
 */
export function densityScope<T>(densityScope: (density: Density) => T): T {
  return densityScope(LocalDensity.current);
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): a hook. Kotlin is always called with a trailing lambda (`onScreenStart { … }`), so the trailing
 * `start` lambda comes first: `onScreenStart(start, cleanUp?)`.
 */
export function onScreenStart(start: () => void, cleanUp: () => void = () => {}): void {
  const latestStart = rememberUpdatedState(start);
  const latestCleanup = rememberUpdatedState(cleanUp);
  // NOTE(port): Expo Router (user decision 2026-10-19): Kotlin keys this on `navigation().currentScreen`; every route
  // now remounts its screen when it regains focus (`RestartOnFocus`), so a mount effect re-runs on the same occasions.
  DisposableEffect([], () => {
    latestStart.value();
    return () => latestCleanup.value();
  });
}

export function rememberInteractionSource(): MutableInteractionSource {
  return remember(() => ({}) as MutableInteractionSource);
}

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    consumeClicks(interactionSource: MutableInteractionSource): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    clickableNoIndication(interactionSource: MutableInteractionSource, onClick: () => void): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    drawColoredShadow(
      color: ComposeColor,
      alpha?: number,
      borderRadius?: Dp,
      shadowRadius?: Dp,
      offsetX?: Dp,
      offsetY?: Dp,
    ): ModifierImpl;
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
ModifierImpl.prototype.consumeClicks = function consumeClicks(
  this: ModifierImpl,
  interactionSource: MutableInteractionSource,
): ModifierImpl {
  return this.clickableNoIndication(interactionSource, () => {
    // consume click
  });
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
ModifierImpl.prototype.clickableNoIndication = function clickableNoIndication(
  this: ModifierImpl,
  _interactionSource: MutableInteractionSource,
  onClick: () => void,
): ModifierImpl {
  return this.clickable({
    onClick: onClick,
    // role = null,
    indication: null,
  });
};

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): Kotlin draws a rounded rect with an Android `Paint.setShadowLayer(shadowRadius, offsetX, offsetY,
 * color)`; the runtime has no shadow-layer drawing, so this uses the `shadow` modifier (boxShadow) with the
 * shadow color, `shadowRadius` as elevation and `borderRadius` corners. `offsetX`/`offsetY` are approximated
 * by the runtime's elevation-derived offset (0, elevation / 2) — the defaults (0, 8 for radius 16) match.
 */
ModifierImpl.prototype.drawColoredShadow = function drawColoredShadow(
  this: ModifierImpl,
  color: ComposeColor,
  alpha = 0.15,
  borderRadius: Dp = 0,
  shadowRadius: Dp = 16,
  _offsetX: Dp = 0,
  _offsetY: Dp = 8,
): ModifierImpl {
  const shadowColor = color.copy({ alpha: alpha });
  return this.shadow(shadowRadius, RoundedCornerShape(borderRadius), false, shadowColor);
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function selectEndTextFieldValue(text: string | null): TextFieldValue {
  return new TextFieldValue(text ?? '', new TextRange(text?.length ?? 0));
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function toDensityPx(self: Dp): number {
  return densityScope((d) => d.toPx(self));
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `Int.toDensityDp()` and `Float.toDensityDp()` are one function (px -> dp).
 */
export function toDensityDp(self: number): Dp {
  return densityScope((d) => d.toDp(self));
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function openUrl(uriHandler: UriHandler, url: string): void {
  uriHandler.openUri(url);
}
