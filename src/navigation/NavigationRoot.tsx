import type { ReactNode } from 'react';
import { composable, compositionLocalOf, CompositionLocalProvider, DisposableEffect } from '@ivy/compose/runtime';
import {
  screenScopedViewModel as runtimeScreenScopedViewModel,
  type ViewModel,
  type ViewModelClass,
  viewModelStore,
} from '@ivy/compose/viewmodel';
import { error } from '@ivy/kotlin/Kotlin';
import type { Navigation } from './Navigation';
import type { Screen } from './Screen';

// @SuppressLint("ComposeCompositionLocalUsage")
const LocalNavigation = compositionLocalOf<Navigation>(() => error('No LocalNavigation'));

export const NavigationRoot = composable(function NavigationRoot({
  navigation,
  navGraph,
}: {
  navigation: Navigation;
  navGraph: (screen: Screen | null) => ReactNode;
}) {
  return (
    <CompositionLocalProvider values={[LocalNavigation.provides(navigation)]}>
      <NavigationRootContent navigation={navigation} navGraph={navGraph} />
    </CompositionLocalProvider>
  );
});

/** NOTE(port): the `CompositionLocalProvider` content lambda (it uses `DisposableEffect`). */
const NavigationRootContent = composable(function NavigationRootContent({
  navigation,
  navGraph,
}: {
  navigation: Navigation;
  navGraph: (screen: Screen | null) => ReactNode;
}) {
  // LocalViewModelStoreOwner.current -> the activity-wide `viewModelStore`
  const store = viewModelStore;
  DisposableEffect([navigation.currentScreen], () => {
    return () => {
      // Destroy viewModels only for non-legacy screens
      if (navigation.lastScreen?.isLegacy === false) {
        store.clear();
      }
    };
  });
  return navGraph(navigation.currentScreen);
});

export function navigation(): Navigation {
  return LocalNavigation.current;
}

/**
 * Provides a [ViewModel] instance scoped the screen's life.
 * When the user navigates away from the screen all screen scoped
 * viewModels are destroyed.
 * Does not apply for legacy screens.
 *
 * NOTE(port): `screenScopedViewModel<T>(factory)` -> `screenScopedViewModel(VMClass)` (reified type -> class
 * argument; the class's static `make` is the factory).
 */
export function screenScopedViewModel<T extends ViewModel>(cls: ViewModelClass<T>): T {
  return runtimeScreenScopedViewModel(cls);
}
