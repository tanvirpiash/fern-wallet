/**
 * Swipe gestures of the main screen (Kotlin `horizontalSwipeListener` / `verticalSwipeListener`). The Kotlin
 * thresholds are in pixels; they are converted to dp here.
 */
import { PixelRatio } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

/** Kotlin `Constants.SWIPE_HORIZONTAL_THRESHOLD` (px): swipe on a tab → the other tab. */
export const SWIPE_HORIZONTAL_THRESHOLD = 200;
/** Kotlin `Constants.SWIPE_DOWN_THRESHOLD_OPEN_MORE_MENU` (px): swipe down on the Home header → more menu. */
export const SWIPE_DOWN_THRESHOLD_OPEN_MORE_MENU = 200;

/** Kotlin px threshold → dp. */
export function pxToDp(px: number): number {
  return px / PixelRatio.get();
}

/**
 * A horizontal swipe (either direction) past `thresholdPx`: Kotlin switched the main tab on swipe left and right.
 * Vertical movement fails it first, so lists keep scrolling.
 */
export function useHorizontalSwipe(thresholdPx: number, onSwipe: () => void): ReturnType<typeof usePanGesture> {
  const threshold = pxToDp(thresholdPx);
  return usePanGesture({
    activeOffsetX: [-24, 24],
    failOffsetY: [-16, 16],
    onDeactivate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) > threshold) scheduleOnRN(onSwipe);
    },
  });
}

/** A downward swipe past `thresholdPx` (Kotlin: swipe down on the home header opens the more menu). */
export function useSwipeDown(thresholdPx: number, onSwipeDown: () => void): ReturnType<typeof usePanGesture> {
  const threshold = pxToDp(thresholdPx);
  return usePanGesture({
    activeOffsetY: 16,
    failOffsetX: [-24, 24],
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > threshold) scheduleOnRN(onSwipeDown);
    },
  });
}
