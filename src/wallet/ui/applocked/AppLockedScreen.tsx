// UI: Fresh UI (Fern). The Kotlin contract + logic are ported 1:1 (props, auto-prompt on start, `osAuthentication`);
// the layout is the new design, not the legacy one.
import * as Effect from 'effect/Effect';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { Context } from '@ivy/android/content/Context';
import { stringResource } from '@ivy/compose/resources';
import { LocalContext } from '@ivy/compose/platform';
import { composable, LaunchedEffect, rememberUpdatedState } from '@ivy/compose/runtime';
import { Button, FText, Icon, Icons, Screen, useFern } from '@ivy/fern/ui';
import { hasLockScreen } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';

/**
 * NOTE(port): Kotlin `BoxWithConstraintsScope.AppLockedScreen(…)` — the scope receiver is dropped.
 * Kotlin has no explicit "continue without authentication" button: `onContinueWithoutAuthentication` is called by
 * `osAuthentication` when the device has no lock screen (same here).
 */
export const AppLockedScreen = composable(function AppLockedScreen({
  onShowOSBiometricsModal,
  onContinueWithoutAuthentication,
}: {
  onShowOSBiometricsModal: () => void;
  onContinueWithoutAuthentication: () => void;
}): ReactNode {
  const { colors, space } = useFern();

  const latestOnContinueWithoutAuthentication = rememberUpdatedState(onContinueWithoutAuthentication);
  const latestOnShowOSBiometricsModal = rememberUpdatedState(onShowOSBiometricsModal);

  const context = LocalContext.current;
  const authenticate = (): void =>
    osAuthentication(
      context,
      () => latestOnShowOSBiometricsModal.value(),
      () => latestOnContinueWithoutAuthentication.value(),
    );

  // To automatically launch the biometric screen on load of this composable
  LaunchedEffect([true], () => Effect.sync(authenticate));

  return (
    <Screen
      footer={
        <Button
          label={stringResource(R.string.unlock)}
          icon={Icons.Fingerprint}
          onPress={authenticate}
          size="l"
          fullWidth
        />
      }
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.l }}>
        <View
          style={{
            width: 152,
            height: 152,
            borderRadius: 76,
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
              borderRadius: 56,
              backgroundColor: colors.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon icon={Icons.Lock} size={44} color="onPrimarySoft" strokeWidth={1.8} />
          </View>
        </View>
        <FText variant="h1" align="center">
          {stringResource(R.string.app_locked)}
        </FText>
        <FText variant="body" color="textMuted" align="center" style={{ maxWidth: 280 }}>
          {stringResource(R.string.authenticate_text)}
        </FText>
      </View>
    </Screen>
  );
});

function osAuthentication(
  context: Context,
  onShowOSBiometricsModal: () => void,
  onContinueWithoutAuthentication: () => void,
): void {
  if (hasLockScreen(context)) {
    onShowOSBiometricsModal();
  } else {
    onContinueWithoutAuthentication();
  }
}

// @Preview Preview_Locked omitted
