import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyDividerLine = composable(function IvyDividerLine({ modifier = Modifier }: { modifier?: ModifierImpl }) {
  return <Spacer modifier={modifier.fillMaxWidth().height(2).background(UI.colors.medium)} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyDividerLineRounded = composable(function IvyDividerLineRounded({
  modifier = Modifier,
}: {
  modifier?: ModifierImpl;
}) {
  return <Spacer modifier={modifier.fillMaxWidth().height(2).background(UI.colors.medium, UI.shapes.rFull)} />;
});

// @Preview Preview omitted
