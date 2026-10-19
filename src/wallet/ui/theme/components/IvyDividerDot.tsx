import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyDividerDot = composable(function IvyDividerDot() {
  return <Spacer modifier={Modifier.size(4).background(UI.colors.mediumInverse, CircleShape)} />;
});

// @Preview Preview omitted
