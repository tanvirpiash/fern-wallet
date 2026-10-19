/** `react-native-gesture-handler` for unit tests (aliased in vitest.config.mts): gestures never fire. */
import { host, passThrough } from './host';

export const GestureHandlerRootView = host('GestureHandlerRootView');
export const GestureDetector = passThrough('GestureDetector');

/** Returns the config as the gesture object (tests may call its callbacks directly). */
export function usePanGesture<T extends object>(config: T): T {
  return config;
}
