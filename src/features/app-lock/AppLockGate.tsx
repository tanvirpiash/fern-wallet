/**
 * Covers the app with the lock screen while locked, and with a plain cover while the app is away with the lock on
 * (`covered`: no frame of the last screen before the lock screen when coming back). Mounting the gate (a new activity: first start or reopening after
 * the app was closed from Recents) locks the app again when the lock is on. The screen stack stays mounted underneath (Expo Router needs its
 * navigator), hidden from accessibility; back while locked leaves the app. Open sheets and dialogs (RN `Modal`s:
 * windows above this one) are hidden while locked (`OverlayGate`) and come back after unlocking.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Icon, Icons, OverlayGate, useFern } from '@fern/fern/ui';
import { AppLockedScreen } from './AppLockedScreen';
import { lockIfEnabled, secureWindowIfLocked, useAppLock } from './appLock';

export function AppLockGate({ children }: { children?: ReactNode }): ReactNode {
  // Before reading `locked`, so the first frame is already covered.
  useState(lockIfEnabled);
  // a new activity starts without the secure flag
  useEffect(secureWindowIfLocked, []);
  const locked = useAppLock((s) => s.locked);
  const covered = useAppLock((s) => s.covered);
  return (
    <>
      <View style={{ flex: 1 }} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        <OverlayGate hidden={locked}>{children}</OverlayGate>
      </View>
      {locked && (
        <View style={StyleSheet.absoluteFill}>
          <ExitOnBack />
          <AppLockedScreen />
        </View>
      )}
      {covered && !locked && <AwayCover />}
    </>
  );
}

/** What the app shows while it is away with the lock on: the background and the leaf, nothing of the screen below. */
function AwayCover(): ReactNode {
  const { colors } = useFern();
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }]}
      importantForAccessibility="no-hide-descendants"
    >
      <Icon icon={Icons.Leaf} size={56} color="primary" strokeWidth={2} />
    </View>
  );
}

function ExitOnBack(): null {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => sub.remove();
  }, []);
  return null;
}
