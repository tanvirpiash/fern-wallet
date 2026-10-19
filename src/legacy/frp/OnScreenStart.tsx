import { DisposableEffect, rememberUpdatedState } from '@ivy/compose/runtime';
import { navigation } from '@ivy/navigation/NavigationRoot';

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): a hook. Kotlin is always called with a trailing lambda (`onScreenStart { … }`), so the trailing
 * `start` lambda comes first: `onScreenStart(start, cleanUp?)`.
 */
export function onScreenStart(start: () => void, cleanUp: () => void = () => {}): void {
  const latestStart = rememberUpdatedState(start);
  const latestCleanup = rememberUpdatedState(cleanUp);
  DisposableEffect([navigation().currentScreen], () => {
    latestStart.value();
    return () => latestCleanup.value();
  });
}
