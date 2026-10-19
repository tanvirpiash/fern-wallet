/**
 * TEMPORARY stand-in for a feature screen until its Fresh UI lands (iteration 4). The nav graph renders it for
 * every screen; it shows which screen is active and offers "back".
 */
import type { ReactNode } from 'react';
import { composable } from '@ivy/compose/runtime';
import { EmptyState, Icons, Screen, TopBar } from '@ivy/fern/ui';
import { navigation } from '@ivy/navigation/NavigationRoot';

export const FreshPlaceholder = composable(function FreshPlaceholder({ name }: { name: string }): ReactNode {
  const nav = navigation();
  const canGoBack = !nav.backStackEmpty();
  return (
    <Screen topBar={<TopBar title={name} onBack={canGoBack ? () => nav.back() : undefined} />}>
      <EmptyState
        icon={Icons.Sparkles}
        title="Fresh UI coming next"
        message={`${name} is wired to its ViewModel; its new screen is built in iteration 4.`}
        action={canGoBack ? 'Go back' : undefined}
        onAction={canGoBack ? () => nav.back() : undefined}
        style={{ flex: 1, justifyContent: 'center' }}
      />
    </Screen>
  );
});
