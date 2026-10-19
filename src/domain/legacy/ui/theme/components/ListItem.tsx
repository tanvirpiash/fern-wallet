import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { nn } from '@ivy/kotlin/Kotlin';
import type { DrawableRes } from '@ivy/R/drawable';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { findContrastTextColor } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ListItem = composable(function ListItem({
  icon,
  defaultIcon,
  text,
  selectedColor,
  onClick,
}: {
  icon: string | null;
  defaultIcon: DrawableRes;
  text: string;
  selectedColor: Color | null;
  onClick: (selected: boolean) => void;
}) {
  const textColor = selectedColor != null ? findContrastTextColor(selectedColor) : UI.colors.pureInverse;

  const medium = UI.colors.medium;
  const rFull = UI.shapes.rFull;

  return (
    <>
      <Row
        modifier={Modifier.clip(UI.shapes.rFull)
          .thenIf(selectedColor == null, (m) => m.border(2, medium, rFull))
          .thenIf(selectedColor != null, (m) => m.background(nn(selectedColor), rFull))
          .clickable(() => {
            onClick(selectedColor != null);
          })}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(12)} />

        <ItemIconSDefaultIcon iconName={icon} defaultIcon={defaultIcon} tint={textColor} />

        <Spacer modifier={Modifier.width(4)} />

        <Text
          modifier={Modifier.padding({ vertical: 10 })}
          text={text}
          style={UI.typo.b2.style({
            color: textColor,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.width(24)} />
      </Row>

      <Spacer modifier={Modifier.width(12)} />
    </>
  );
});
