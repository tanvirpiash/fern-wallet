import type { Context } from '@ivy/android/content/Context';
import { LocalContext, LocalView, type RootView } from '@ivy/compose/platform';
import type { IvyContext } from '@ivy/design/IvyContext';
import type { IvyDesign } from '@ivy/design/api/IvyDesign';
import { ivyContext } from '@ivy/design/api/IvyUI';
import { IvyWalletDesign } from '@ivy/design/api/systems/IvyWalletDesign';
import type { RootScreen } from '@ivy/domain/RootScreen';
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
 * NOTE(port): Kotlin casts the activity (`LocalContext.current`) to `RootScreen`. The runtime's `LocalContext`
 * holds the application `Context`, so this only works where the app provides its `RootScreen` implementation
 * through `LocalContext` (see the final port report: runtime gap).
 */
export function rootScreen(): RootScreen {
  return LocalContext.current as unknown as RootScreen;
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
