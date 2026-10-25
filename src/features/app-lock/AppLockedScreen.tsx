import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@ivy/core/i18n';
import { Button, FText, Icon, Icons, Screen, useFern } from '@ivy/fern/ui';
import { authenticateToUnlock, unlockApp } from './appLock';

/**
 * The lock screen: prompts right away and on "Unlock". A device without a lock screen (no PIN, pattern or
 * biometrics) can't authenticate, so it just unlocks (Kotlin `osAuthentication`).
 */
export function AppLockedScreen(): ReactNode {
  const { colors, radius, space } = useFern();

  const authenticate = useCallback(() => {
    void (async () => {
      const level = await LocalAuthentication.getEnrolledLevelAsync().catch(() => null);
      if (level === LocalAuthentication.SecurityLevel.NONE) unlockApp();
      else await authenticateToUnlock();
    })().catch((e: unknown) => {
      // the prompt couldn't open (no activity, internal error): stays locked, "Unlock" tries again
      console.warn('[app-lock] authentication failed', e);
    });
  }, []);

  useEffect(authenticate, [authenticate]);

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
