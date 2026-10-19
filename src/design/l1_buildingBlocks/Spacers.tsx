import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const SpacerVer = composable(function SpacerVer({ height }: { height: Dp }) {
  return <Spacer modifier={Modifier.height(height)} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const SpacerHor = composable(function SpacerHor({ width }: { width: Dp }) {
  return <Spacer modifier={Modifier.width(width)} />;
});

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `RowScope.SpacerWeight` — receiver dropped (works inside a Row/Column).
 */
export const SpacerWeight = composable(function SpacerWeight({ weight }: { weight: number }) {
  return <Spacer modifier={Modifier.weight(weight)} />;
});
