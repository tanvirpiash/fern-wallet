import { appRuntime } from '@ivy/di/AppRuntime';
import { binds, hiltModule } from '@ivy/di/Hilt';
import type { Context } from '@ivy/android/content/Context';
import { Features } from '../features/Features';
import { IvyFeatures } from '../features/IvyFeatures';

/** @Module @InstallIn(SingletonComponent::class) */
export const IvyCoreBindingsModule = hiltModule({
  /** @Binds */
  bindFeatures: () => binds(Features, IvyFeatures),
});

/** @EntryPoint @InstallIn(SingletonComponent::class) */
export interface FeaturesEntryPoint {
  getFeatures(): Features;
}

/**
 * NOTE(port): Hilt's `EntryPointAccessors.fromApplication(context, FeaturesEntryPoint::class.java)` →
 * `FeaturesEntryPoint.fromApplication(context)`, which resolves `Features` from the app runtime.
 */
export const FeaturesEntryPoint = {
  fromApplication(context: Context): FeaturesEntryPoint {
    void context;
    return {
      getFeatures: () => appRuntime().runSync(Features.Tag) as Features,
    };
  },
};
