import { Row } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { TextAlign, type TextStyle } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import type { Color, Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { Transparent, White } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyIcon } from '@ivy/design/l1_buildingBlocks/IvyIcon';
import { SpacerHor } from '@ivy/design/l1_buildingBlocks/Spacers';
import { Background } from '@ivy/design/l1_buildingBlocks/data/Background';
import { padding } from '@ivy/design/utils/Padding';
import { error } from '@ivy/kotlin/Kotlin';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Button = composable(function Button({
  modifier = Modifier,
  text,
  mode = Mode.WRAP_CONTENT,
  background,
  textStyle,
  iconLeft = null,
  iconRight = null,
  iconTint = White,
  iconPadding = 12,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  mode?: Mode;
  background?: Background;
  textStyle?: TextStyle;
  /** @DrawableRes */
  iconLeft?: string | null;
  /** @DrawableRes */
  iconRight?: string | null;
  iconTint?: Color;
  iconPadding?: Dp;
  onClick: () => void;
}) {
  const background_ =
    background ??
    Background.Solid({
      color: UI.colors.primary,
      shape: UI.shapes.rFull,
      padding: padding({
        horizontal: 24,
        vertical: 12,
      }),
    });
  const textStyle_ =
    textStyle ??
    UI.typo.b1.style({
      color: White,
      textAlign: TextAlign.Center,
    });
  const icon = iconLeft ?? iconRight ?? error("If you don't add icon, use Button()");
  return (
    <Row
      modifier={modifier.clipBackground(background_).clickable(onClick).backgroundOf(background_)}
      verticalAlignment={Alignment.CenterVertically}
      horizontalArrangement={Arrangement.SpaceBetween}
    >
      {mode !== Mode.WRAP_CONTENT || iconLeft != null ? (
        <>
          <IvyIcon icon={icon} tint={iconLeft != null ? iconTint : Transparent} />

          <SpacerHor width={iconPadding} />
        </>
      ) : null}

      <Text text={text} style={textStyle_} />

      {mode !== Mode.WRAP_CONTENT || iconRight != null ? (
        <>
          <SpacerHor width={iconPadding} />

          <IvyIcon icon={icon} tint={iconRight != null ? iconTint : Transparent} />
        </>
      ) : null}
    </Row>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum Mode {
  WRAP_CONTENT = 'WRAP_CONTENT',
  FILL_MAX_WIDTH = 'FILL_MAX_WIDTH',
}

// @Preview Preview_IconLeft_Wrap omitted
// @Preview Preview_IconRight_Wrap omitted
// @Preview Preview_IconLeft_FillMax omitted
// @Preview Preview_IconRight_FillMax omitted
