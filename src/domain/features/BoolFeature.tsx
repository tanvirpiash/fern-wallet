import * as Effect from 'effect/Effect';
import type { Context } from '@ivy/android/content/Context';
import { isFeatureEnabled, type FeatureFlag } from '@ivy/features/feature-flags/data/featureFlags';
import { useFeature } from '@ivy/features/feature-flags/hooks/useFeature';

/**
 * @Immutable
 *
 * Transitional adapter (iteration 9): the not-yet-migrated ViewModels read feature flags through `Features` /
 * `BoolFeature`; both delegate to `@ivy/features/feature-flags` (same data store keys). Goes away with its last caller.
 */
export class BoolFeature {
  constructor(readonly flag: FeatureFlag) {}

  /** @Composable — a hook: call it during render. */
  asEnabledState(): boolean {
    // oxlint-disable-next-line react-hooks/rules-of-hooks -- called from ViewModel `uiState()` during render
    return useFeature(this.flag);
  }

  isEnabled(_appContext: Context): Effect.Effect<boolean> {
    return Effect.sync(() => isFeatureEnabled(this.flag));
  }
}
