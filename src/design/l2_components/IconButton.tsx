import { composable } from '@ivy/compose/runtime';
import { CircleShape, type Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { White } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { IvyIcon } from '@ivy/design/l1_buildingBlocks/IvyIcon';
import { Background } from '@ivy/design/l1_buildingBlocks/data/Background';
import { padding } from '@ivy/design/utils/Padding';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IconButton = composable(function IconButton({
  modifier = Modifier,
  icon,
  iconTint = White,
  background,
  onClick,
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  iconTint?: Color;
  background?: Background;
  onClick: () => void;
}) {
  const background_ =
    background ??
    Background.Solid({
      color: UI.colors.primary,
      shape: CircleShape,
      padding: padding({ all: 8 }),
    });
  return (
    <IvyIcon
      modifier={modifier
        .clipBackground(background_)
        .clickable(() => {
          onClick();
        })
        .backgroundOf(background_)}
      icon={icon}
      tint={iconTint}
    />
  );
});

// @Preview Preview omitted
