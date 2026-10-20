/**
 * Covers the app with the lock screen while locked. The screen stack stays mounted underneath (Expo Router needs its
 * navigator), hidden from accessibility; back while locked leaves the app.
 */
import { useEffect, type ReactNode } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { AppLockedScreen } from './AppLockedScreen';
import { useAppLock } from './appLock';

export function AppLockGate({ children }: { children?: ReactNode }): ReactNode {
  const locked = useAppLock((s) => s.locked);
  return (
    <>
      <View style={{ flex: 1 }} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        {children}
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
