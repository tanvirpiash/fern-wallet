import { useCallback, useEffect, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { t } from '@fern/core/i18n';
import { Button, FText, Icon, Icons, Screen, useFern } from '@fern/fern/ui';
import { isUnlockPromptOpen, promptUnlock } from './appLock';

/**
 * The lock screen: prompts when shown, each time the app comes back to the foreground while locked (the lock can
 * happen while it's away, or the prompt was cancelled before), and on "Unlock". A return from the prompt's own
 * device-credential screen (PIN / pattern: another activity) doesn't prompt again: a cancel never loops.
 */
export function AppLockedScreen(): ReactNode {
  const { colors, radius, space } = useFern();

  const authenticate = useCallback(() => {
    promptUnlock().catch((e: unknown) => {
      // the prompt couldn't open (no activity, internal error): stays locked, "Unlock" tries again
      console.warn('[app-lock] authentication failed', e);
    });
  }, []);

  useEffect(() => {
    // in the background (e.g. started by a deep link), the prompt waits for the app to come to the foreground
    if (AppState.currentState !== 'background') authenticate();
    let last = AppState.currentState as string | null | undefined;
    let leftDuringPrompt = false;
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && last === 'active') leftDuringPrompt = isUnlockPromptOpen();
      if (next === 'active' && last !== 'active') {
        if (!leftDuringPrompt) authenticate();
        leftDuringPrompt = false;
      }
      last = next;
    });
    return () => sub.remove();
  }, [authenticate]);

  return (
    <Screen footer={<Button label={t('unlock')} icon={Icons.Fingerprint} onPress={authenticate} size="l" fullWidth />}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.l }}>
        <View
          style={{
            width: 152,
            height: 152,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: space.l,
          }}
        >
          <View
            style={{
              width: 112,
              height: 112,
              borderRadius: radius.pill,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={Icons.Lock} size={44} color="onPrimarySoft" strokeWidth={1.8} />
          </View>
        </View>
        <FText variant="h1" align="center">
          {t('app_locked')}
        </FText>
        <FText variant="body" color="textMuted" align="center" style={{ maxWidth: 280 }}>
          {t('authenticate_text')}
        </FText>
      </View>
    </Screen>
  );
}
