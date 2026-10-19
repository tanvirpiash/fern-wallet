import type { ReactNode } from 'react';
import { composable, remember } from '@ivy/compose/runtime';
import { IvyMaterial3Theme } from '@ivy/design/system/IvyMaterial3Theme';
import { Navigation } from './Navigation';
import { NavigationRoot } from './NavigationRoot';

export const IvyPreview = composable(function IvyPreview({
  dark = false,
  children,
}: {
  dark?: boolean;
  children?: ReactNode;
}) {
  // NOTE(port): `Navigation()` is created on every recomposition in Kotlin; remembered here so the
  // React tree (and `NavigationRoot`'s DisposableEffect) stays stable.
  const navigation = remember(() => new Navigation());
  return (
    <NavigationRoot
      navigation={navigation}
      navGraph={() => (
        <IvyMaterial3Theme dark={dark} isTrueBlack={false}>
          {children}
        </IvyMaterial3Theme>
      )}
    />
  );
});
