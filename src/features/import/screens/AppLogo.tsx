/** An import source's app logo (original colors) in a neutral tile. */
import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, View } from 'react-native';
import { useFern } from '@ivy/fern/ui';

export function AppLogo({ source, size = 44 }: { source: ImageSourcePropType; size?: number }): ReactNode {
  const { colors, radius } = useFern();
  const glyph = Math.round(size * 0.68);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size >= 56 ? radius.l : radius.m,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Image source={source} style={{ width: glyph, height: glyph }} resizeMode="contain" />
    </View>
  );
}
