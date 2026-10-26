/**
 * Covers the app with the lock screen while locked. Mounting the gate (a new activity: first start or reopening after
 * the app was closed from Recents) locks the app again when the lock is on. The screen stack stays mounted underneath (Expo Router needs its
 * navigator), hidden from accessibility; back while locked leaves the app. Open sheets and dialogs (RN `Modal`s:
 * windows above this one) are hidden while locked (`OverlayGate`) and come back after unlocking.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { OverlayGate } from '@fern/fern/ui';
import { AppLockedScreen } from './AppLockedScreen';
import { lockIfEnabled, useAppLock } from './appLock';

export function AppLockGate({ children }: { children?: ReactNode }): ReactNode {
  // Before reading `locked`, so the first frame is already covered.
  useState(lockIfEnabled);
  const locked = useAppLock((s) => s.locked);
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
    </>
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
