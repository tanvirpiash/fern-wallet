import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import type { TextStyle } from '@ivy/compose/text';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { nn } from '@ivy/kotlin/Kotlin';
import type { IvyPadding } from './data/IvyPadding';
import '@ivy/design/utils/Compose';
import '@ivy/design/utils/Padding';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyText = composable(function IvyText({
  modifier = Modifier,
  text,
  typo,
  padding = null,
}: {
  modifier?: ModifierImpl;
  text: string;
  typo: TextStyle;
  padding?: IvyPadding | null;
}) {
  return (
    <Text
      modifier={Modifier.thenIf(padding != null, (m) => m.ivyPadding(nn(padding))).then(modifier)}
      text={text}
      style={typo}
    />
  );
});
