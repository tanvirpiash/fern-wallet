import { Spacer } from '@ivy/compose/foundation/layout';
import { LinearProgressIndicator } from '@ivy/compose/material3';
import { composable, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import type { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { Red } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyModal } from './IvyModal';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const ProgressModal = overlayComposable(function ProgressModal({
  id = UUID.randomUUID(),
  title,
  description,
  visible,
  color = UI.colors.orange,
  dismiss = () => {},
}: {
  id?: UUID;
  title: string;
  description: string;
  visible: boolean;
  color?: Color;
  dismiss?: () => void;
}) {
  return (
    <IvyModal id={id} visible={visible} dismiss={dismiss} PrimaryAction={() => null}>
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={title}
        style={UI.typo.b1.style({
          color: Red,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={description}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.Medium,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <LinearProgressIndicator
        modifier={Modifier.fillMaxWidth().padding({ horizontal: 32 }).height(8).clip(UI.shapes.rFull)}
        color={color}
      />

      <Spacer modifier={Modifier.height(48)} />
    </IvyModal>
  );
});
