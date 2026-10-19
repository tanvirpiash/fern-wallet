/** `react-native-safe-area-context` for unit tests (aliased in vitest.config.mts): zero insets. */
import { passThrough } from './host';

const zeroInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export const SafeAreaProvider = passThrough('SafeAreaProvider');
export function useSafeAreaInsets() {
  return zeroInsets;
}
