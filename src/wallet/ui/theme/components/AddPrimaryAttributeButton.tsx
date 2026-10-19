import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const AddPrimaryAttributeButton = composable(function AddPrimaryAttributeButton({
  icon,
  text,
  onClick,
}: {
  /** @DrawableRes */
  icon: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <Row
      modifier={Modifier.fillMaxWidth()
        .padding({ horizontal: 16 })
        .clip(UI.shapes.r4)
        .background(UI.colors.medium, UI.shapes.r4)
        .clickable(onClick)
        .padding({ vertical: 20 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon icon={icon} />

      <Spacer modifier={Modifier.width(8)} />

      <Text
        text={text}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.Bold,
        })}
      />
    </Row>
  );
});

// @Preview PreviewAddPrimaryAttributeButton omitted
