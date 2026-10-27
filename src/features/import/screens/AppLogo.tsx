/** An import source's app logo (original colors) in a neutral tile; no logo = a wallet glyph. */
import type { ReactNode } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { View } from 'react-native';
import { Icon, Icons, tileRadius, useFern } from '@fern/fern/ui';

export function AppLogo({ source, size = 44 }: { source: ImageProps['source'] | null; size?: number }): ReactNode {
  const { colors } = useFern();
  const glyph = Math.round(size * 0.68);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: tileRadius(size),
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {source ? (
        <Image source={source} style={{ width: glyph, height: glyph }} contentFit="contain" />
      ) : (
        <Icon icon={Icons.Wallet} size={Math.round(size * 0.5)} color="textMuted" />
      )}
    </View>
  );
}
