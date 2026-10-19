import { PixelRatio } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalView } from '@ivy/compose/platform';

/**
 * NOTE(port): `androidx.core.graphics.Insets` / `WindowInsetsCompat` aren't in the runtime; minimal equivalents
 * backed by react-native-safe-area-context (system bars) and the keyboard height from `LocalView` (IME).
 * Values are in px, like Android.
 */
export interface Insets {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export type WindowInsetsType = 'statusBars' | 'navigationBars' | 'ime';

export interface WindowInsetsCompat {
  getInsets(type: WindowInsetsType): Insets;
  isVisible(type: WindowInsetsType): boolean;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): a hook (uses `useSafeAreaInsets`) — call it at the top level of a composable.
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
export function navigationBarInsets(): Insets {
  const windowInsets_ = windowInsets();
  return windowInsets_.getInsets('navigationBars');
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function keyboardOnlyWindowInsets(): Insets {
  const windowInsets_ = windowInsets();
  return windowInsets_.getInsets('ime');
}
