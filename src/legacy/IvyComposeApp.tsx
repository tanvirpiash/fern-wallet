import type { Context } from '@ivy/android/content/Context';
import { LocalContext, LocalView, type RootView } from '@ivy/compose/platform';
import { compositionLocalOf } from '@ivy/compose/runtime';
import type { IvyContext } from '@ivy/design/IvyContext';
import type { IvyDesign } from '@ivy/design/api/IvyDesign';
import { ivyContext } from '@ivy/design/api/IvyUI';
import { IvyWalletDesign } from '@ivy/design/api/systems/IvyWalletDesign';
import type { RootScreen } from '@ivy/domain/RootScreen';
import { error } from '@ivy/kotlin/Kotlin';
import type { IvyWalletCtx } from './IvyWalletCtx';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function ivyWalletCtx(): IvyWalletCtx {
  return ivyContext() as IvyWalletCtx;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `android.view.View` -> the runtime's `RootView` (keyboard + haptics helpers).
 */
export function rootView(): RootView {
  return LocalView.current;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): there's no `AppCompatActivity` in React Native; the app `Context` stands in for it.
 */
export function rootActivity(): Context {
  return LocalContext.current;
}

/**
 * NOTE(port): the root `RootScreen` (Kotlin: the activity, `LocalContext.current as RootScreen`). React Native has no
 * Activity in `LocalContext`, so the app root (`RootActivity.tsx`) provides its `RootScreen` implementation here.
 */
export const LocalRootScreen = compositionLocalOf<RootScreen>(() => error('No LocalRootScreen'));

/** NOTE(port): Kotlin casts the activity (`LocalContext.current`) to `RootScreen`; reads `LocalRootScreen` instead. */
export function rootScreen(): RootScreen {
  return LocalRootScreen.current;
}

// @Preview IvyWalletComponentPreview omitted (preview-only helper)

// @Preview IvyWalletPreview omitted (preview-only helper)

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function appDesign(context: IvyWalletCtx): IvyDesign {
  return new (class extends IvyWalletDesign {
    override context(): IvyContext {
      return context;
    }
  })();
}
