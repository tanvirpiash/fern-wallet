/**
 * An import source's app logo (`ImportType.logo()` drawable, original colors) in a neutral tile.
 * NOTE: rendered through the compose `Image` shim (`@ivy/compose/image`), the only drawable renderer: `ItemIcon`
 * (`neutral` included) always tints its drawable, and these logos keep their own colors.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Image, painterResource } from '@ivy/compose/image';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { useFern } from '@ivy/fern/ui';

export function AppLogo({ drawable, size = 44 }: { drawable: string; size?: number }): ReactNode {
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
      <Image painter={painterResource(drawable)} modifier={Modifier.size(glyph)} />
    </View>
  );
}
