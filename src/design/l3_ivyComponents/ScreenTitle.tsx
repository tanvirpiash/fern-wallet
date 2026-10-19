import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import type { TextStyle } from '@ivy/compose/text';
import type { Color, Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ScreenTitleLarge = composable(function ScreenTitleLarge({
  text,
  paddingStart = 0,
  textColor,
}: {
  text: string;
  paddingStart?: Dp;
  textColor?: Color;
}) {
  const textColor_ = textColor ?? UI.colors.primary;
  return (
    <ScreenTitle
      modifier={Modifier.padding({ start: paddingStart })}
      text={text}
      textStyle={UI.typo.h1.colorAs(textColor_)}
    />
  );
});

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): the two Kotlin `ScreenTitle` overloads are one component, dispatching on `textStyle`:
 * - `ScreenTitle(text, paddingStart = 0.dp, textColor = UI.colors.primary)` (h2)
 * - `ScreenTitle(modifier = Modifier, text, textStyle)`
 */
export const ScreenTitle = composable(function ScreenTitle(
  props:
    | { text: string; paddingStart?: Dp; textColor?: Color; textStyle?: undefined; modifier?: undefined }
    | { modifier?: ModifierImpl; text: string; textStyle: TextStyle; paddingStart?: undefined; textColor?: undefined },
) {
  if (props.textStyle === undefined) {
    const { text, paddingStart = 0 } = props;
    const textColor = props.textColor ?? UI.colors.primary;
    return (
      <ScreenTitle
        modifier={Modifier.padding({ start: paddingStart })}
        text={text}
        textStyle={UI.typo.h2.colorAs(textColor)}
      />
    );
  }
  const { modifier = Modifier, text, textStyle } = props;
  return <Text modifier={modifier} text={text} style={textStyle} />;
});

// @Preview Preview_Large omitted
// @Preview Preview_Standard omitted
