import { binding, hiltModule, provides, type Injectable } from '@ivy/di/Hilt';
import { CoroutineScope } from '@ivy/kotlin/coroutines';
import { DispatchersProvider } from '../threading/DispatchersProvider';

/** @Module @InstallIn(SingletonComponent::class) */
export const BaseModule = hiltModule({
  /** @AppCoroutineScope @Provides */
  provideApplicationCoroutineScope: () =>
    provides(
      AppCoroutineScope,
      () => [DispatchersProvider] as const,
      (dispatchers) => {
        // NOTE(port): `CoroutineScope(dispatchers.main + SupervisorJob())` — there are no dispatchers in JS and
        // `CoroutineScope` already behaves like a supervisor (one failing child doesn't cancel the others).
        void dispatchers;
        return new CoroutineScope('AppCoroutineScope');
      },
    ),
});

/**
 * @Retention(AnnotationRetention.BINARY) @Qualifier annotation class AppCoroutineScope
 *
 * NOTE(port): the qualifier becomes the injectable key itself: inject `@AppCoroutineScope scope: CoroutineScope`
 * by listing `AppCoroutineScope` in the deps.
 */
export const AppCoroutineScope: Injectable<CoroutineScope> = binding<CoroutineScope>(
  'com.ivy.base.di.AppCoroutineScope',
  () => BaseModule.provideApplicationCoroutineScope,
);
