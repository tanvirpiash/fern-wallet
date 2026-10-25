/**
 * How much of the window the soft keyboard covers, for edge-to-edge layouts (the app and RN's Modal windows are
 * edge-to-edge, so Android never resizes them for the keyboard: `adjustResize` has no effect).
 * RN's `keyboardDidShow` height leaves out the navigation bar, but the keyboard's inset starts at the screen bottom,
 * behind that bar — the emulator walk (run 37) measured the Add buttons exactly one nav-bar height (24 dp) under the
 * keyboard. So the covered height is the event height + the bottom safe-area inset.
 */
import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Height (dp) the keyboard covers at the bottom of the window; 0 while it's hidden or `active` is false. */
export function useKeyboardInset(active = true): number {
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!active) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
      setHeight(0);
    };
  }, [active]);
  return height > 0 ? height + insets.bottom : 0;
}
