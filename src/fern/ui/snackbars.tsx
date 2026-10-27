/**
 * Material 3 snackbars for `showToast` (Expo UI's Compose `SnackbarHost`, queued, about 4 s each), in the app's
 * inverse colors, above FABs and bottom bars. Mount it once, inside the theme (the root layout). They draw in the app's
 * window: a message raised while a sheet or dialog stays open shows once it closes, if still on screen.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import type { SnackbarHostRef } from '@expo/ui/jetpack-compose';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setToastHandler } from '@fern/core/toast';
import { composeModifiers, composeViews } from './compose';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';

export function Snackbars(): ReactNode {
  const { colors, space } = useFern();
  const insets = useSafeAreaInsets();
  const host = useRef<SnackbarHostRef>(null);
  useEffect(() => {
    setToastHandler((message) => {
      void host.current?.showSnackbar({ message, duration: 'short' });
    });
    return () => setToastHandler(null);
  }, []);
  const { Snackbar, SnackbarHost } = composeViews();
  return (
    <MaterialHost
      matchContents={{ vertical: true }}
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + space.fabClearance - space.xl }}
    >
      <SnackbarHost ref={host} modifiers={[composeModifiers().padding(space.gutter, 0, space.gutter, 0)]}>
        <Snackbar containerColor={colors.text} contentColor={colors.bg} actionContentColor={colors.primarySoft} />
      </SnackbarHost>
    </MaterialHost>
  );
}
