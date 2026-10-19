/**
 * Root wrapper for every Fern surface: gesture-handler root + theme + status/navigation bar styling.
 * The app root renders `<FernRoot mode={fernModeOf(theme, systemDark)}>…</FernRoot>` once, inside the
 * composition-local providers (sheets/dialogs use RN `Modal`, which keeps React context).
 */
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { FernThemeProvider, useFern } from './theme/FernTheme';
import type { FernMode } from './theme/tokens';

export function FernRoot({ mode, children }: { mode: FernMode; children?: ReactNode }): ReactNode {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <FernThemeProvider mode={mode}>
        <FernBackground>{children}</FernBackground>
      </FernThemeProvider>
    </GestureHandlerRootView>
  );
}

function FernBackground({ children }: { children?: ReactNode }): ReactNode {
  const { colors, isDark } = useFern();
  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
