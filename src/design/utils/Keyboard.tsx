import { LocalView, type RootView } from '@ivy/compose/platform';
import { mutableStateOf, remember, type State } from '@ivy/compose/runtime';
import { onEvent } from './Compose';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): React Native can't force the soft keyboard open without focusing a TextInput; focusing the
 * input (e.g. `FocusRequester.requestFocus()`) shows it. No-op here.
 */
export function showKeyboard(_self: RootView): void {
  // imm.showSoftInput(this, InputMethodManager.SHOW_FORCED)
}

/**
 * NOTE(port): two Kotlin functions share this name — the `@Composable fun hideKeyboard()` (reads
 * `LocalView.current`, call during render) and `fun View.hideKeyboard()` (pass the view).
 */
export function hideKeyboard(self?: RootView): void {
  if (self === undefined) {
    LocalView.current.hideKeyboard();
    return;
  }
  self.hideKeyboard();
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * A hook — call it at the top level of a composable.
 */
export function keyboardVisibleState(): State<boolean> {
  const rootView = LocalView.current;

  const keyboardVisible = remember(() => mutableStateOf(false));

  onEvent({
    logic: () => {
      addKeyboardListener(rootView, (it) => {
        keyboardVisible.value = it;
      });
    },
  });

  return keyboardVisible;
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `doOnLayout` + `OnGlobalLayoutListener` -> RN keyboard show/hide events. Like Kotlin, the
 * listener is never removed.
 */
export function addKeyboardListener(self: RootView, keyboardCallback: (visible: boolean) => void): void {
  // get init state of keyboard
  let keyboardVisible = isKeyboardOpen(self);

  // callback as soon as the layout is set with whether the keyboard is open or not
  keyboardCallback(keyboardVisible);

  // whenever the layout resizes/changes, callback with the state of the keyboard.
  self.addKeyboardListener((shown) => {
    // NOTE(port): `isKeyboardOpen(this)` -> the shown/hidden flag of the keyboard event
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
