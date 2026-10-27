/** The loading indicator: Material 3's `LoadingIndicator` (Expo UI, Compose). Spinners are for blocking work only. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { composeModifiers, composeViews } from './compose';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';

/** dp per size (Material 3's indicator is 48 dp; 24 dp fits a button) */
const SIZE = { small: 24, large: 48 } as const;

export function Spinner({ size = 'large', color }: { size?: 'small' | 'large'; color?: string }): ReactNode {
  const { colors } = useFern();
  const { LoadingIndicator } = composeViews();
  const dp = SIZE[size];
  return (
    <View accessibilityRole="progressbar">
      <MaterialHost matchContents>
        <LoadingIndicator color={color ?? colors.primary} modifiers={[composeModifiers().size(dp, dp)]} />
      </MaterialHost>
    </View>
  );
}
