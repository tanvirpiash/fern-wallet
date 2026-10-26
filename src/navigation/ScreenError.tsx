/**
 * A screen that threw while rendering (Expo Router error boundary of the root stack): the error and "Try again", with
 * back to the previous screen (or Main when it was the first one). The rest of the app keeps working.
 */
import { router, type ErrorBoundaryProps } from 'expo-router';
import type { ReactNode } from 'react';
import { t } from '@fern/core/i18n';
import { EmptyState, Icons, Screen, TopBar } from '@fern/fern/ui';

export function ScreenError({ error, retry }: ErrorBoundaryProps): ReactNode {
  console.error('[screen] render failed', error);
  const back = (): void => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen topBar={<TopBar onBack={back} />}>
      <EmptyState
        fill
        icon={Icons.Error}
        title={t('screen_error_title')}
        message={t('screen_error_message', error.message || String(error))}
        action={t('start_failed_retry')}
        onAction={() => void retry()}
      />
    </Screen>
  );
}
