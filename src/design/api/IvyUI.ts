import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import { compositionLocalOf } from '@ivy/compose/runtime';
import type { IvyContext } from '@ivy/design/IvyContext';
import { error } from '@ivy/kotlin/Kotlin';
import type { TimeFormatter } from '@ivy/ui/time/TimeFormatter';

// NOTE(port): the `IvyUI` theme wrapper composable (legacy `IvyTheme` + `Surface` + `BoxWithConstraints`) was removed with
// the legacy UI in iteration 6 (Fresh UI). The composition locals stay: the app root (`RootActivity.tsx`) provides them.

export const LocalIvyContext = compositionLocalOf<IvyContext>(() => error('No LocalIvyContext'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeConverter = compositionLocalOf<TimeConverter>(() => error('No LocalTimeConverter'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeProvider = compositionLocalOf<TimeProvider>(() => error('No LocalTimeProvider'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeFormatter = compositionLocalOf<TimeFormatter>(() => error('No LocalTimeFormatter'));

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function ivyContext(): IvyContext {
  return LocalIvyContext.current;
}
