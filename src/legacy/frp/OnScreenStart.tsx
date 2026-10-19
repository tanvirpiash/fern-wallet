import { DisposableEffect, rememberUpdatedState } from '@ivy/compose/runtime';

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): a hook. Kotlin is always called with a trailing lambda (`onScreenStart { … }`), so the trailing
 * `start` lambda comes first: `onScreenStart(start, cleanUp?)`.
 */
export function onScreenStart(start: () => void, cleanUp: () => void = () => {}): void {
  const latestStart = rememberUpdatedState(start);
  const latestCleanup = rememberUpdatedState(cleanUp);
  // NOTE(port): Expo Router (user decision 2026-10-19): Kotlin keys this on `navigation().currentScreen`; every route
  // now remounts its screen when it regains focus (`RestartOnFocus`), so a mount effect re-runs on the same occasions.
  DisposableEffect([], () => {
    latestStart.value();
    return () => latestCleanup.value();
  });
}
