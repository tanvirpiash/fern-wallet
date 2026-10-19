import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { TextAlign, type TextStyle } from '@ivy/compose/text';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { White } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { Background } from '@ivy/design/l1_buildingBlocks/data/Background';
import { padding } from '@ivy/design/utils/Padding';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Button = composable(function Button({
  modifier = Modifier,
  text,
  background,
  textStyle,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  background?: Background;
  textStyle?: TextStyle;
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
    UI.typo.b2.style({
      color: White,
      textAlign: TextAlign.Center,
    });
  return (
    <Text
      modifier={modifier.clipBackground(background_).clickable(onClick).backgroundOf(background_)}
      text={text}
      style={textStyle_}
    />
  );
});

// @Preview Preview_Solid omitted
// @Preview Preview_Outlined omitted
// @Preview Preview_FillMaxWidth omitted
