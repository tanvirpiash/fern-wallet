import { Divider } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const TransactionsDividerLine = composable(function TransactionsDividerLine({
  modifier = Modifier,
  paddingHorizontal = 24,
}: {
  modifier?: ModifierImpl;
  paddingHorizontal?: Dp;
}) {
  return (
    <Divider
      modifier={modifier.fillMaxWidth().padding({ horizontal: paddingHorizontal })}
      color={UI.colors.medium}
      thickness={2}
    />
  );
});
