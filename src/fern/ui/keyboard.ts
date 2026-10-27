/**
 * How much of the window the soft keyboard covers, for edge-to-edge layouts (the app's window is edge-to-edge, so
 * Android never resizes it for the keyboard: `adjustResize` has no effect; Compose sheets and dialogs pad their own
 * windows for it).
 * RN's `keyboardDidShow` height leaves out the navigation bar, but the keyboard's inset starts at the screen bottom,
 * behind that bar — the emulator walk (run 37) measured the Add buttons exactly one nav-bar height (24 dp) under the
 * keyboard. So the covered height is the event height + the bottom safe-area inset.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Height (dp) the keyboard covers at the bottom of the window; 0 while it's hidden or `active` is false. */
export function useKeyboardInset(active = true): number {
  const insets = useSafeAreaInsets();
  // a keyboard already open (e.g. a sheet opening over a focused field) counts from the start
  const [height, setHeight] = useState(() => (active ? (Keyboard.metrics()?.height ?? 0) : 0));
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

// ---------------------------------------------------------------- overlays own the keyboard

let openOverlays = 0;
const overlayListeners = new Set<() => void>();
const subscribeOverlays = (listener: () => void): (() => void) => {
  overlayListeners.add(listener);
  return () => overlayListeners.delete(listener);
};
const notifyOverlays = (): void => overlayListeners.forEach((listener) => listener());
const changeOpenOverlays = (delta: 1 | -1): void => {
  openOverlays += delta;
  notifyOverlays();
};

/** A `Sheet` / `Dialog` / `ProgressDialog` counts as open while its Modal window is on screen (`open`). */
export function useRegisterOverlay(open: boolean): void {
  useEffect(() => {
    if (!open) return;
    changeOpenOverlays(1);
    return () => changeOpenOverlays(-1);
  }, [open]);
}

/**
 * An overlay window is open. It takes the input focus, so the keyboard is its own: a `Screen` under it must not make
 * room for that keyboard (its content and footer jumped up behind the scrim).
 */
export function useOverlayOpen(): boolean {
  return useSyncExternalStore(subscribeOverlays, () => openOverlays > 0);
}
