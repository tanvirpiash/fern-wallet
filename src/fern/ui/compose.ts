/**
 * Expo UI's Jetpack Compose views (`@expo/ui/jetpack-compose`): the Material 3 date and time picker dialogs. Loaded
 * the first time a picker opens, not when the app starts (the package's index brings in every component). Metro
 * bundles the `require`d module; `require` runs it on the first call (tests: a static import through the stub,
 * vitest.config.mts).
 */
type Compose = typeof import('@expo/ui/jetpack-compose');

let views: Compose | null = null;

export function composeViews(): Compose {
  return (views ??= require('@expo/ui/jetpack-compose') as Compose);
}
