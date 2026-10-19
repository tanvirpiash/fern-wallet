import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import type { Color, Dp, Shape as ShapeType } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): like Kotlin, `modifier` is ignored.
 */
export const Shape = composable(function Shape({
  size,
  shape,
  color,
}: {
  modifier?: ModifierImpl;
  size: Dp;
  shape: ShapeType;
  color: Color;
}) {
  return <Spacer modifier={Modifier.size(size).background(color, shape)} />;
});

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): like Kotlin, `modifier` is ignored.
 */
export const ShapeOutlined = composable(function ShapeOutlined({
  size,
  shape,
  borderColor,
  borderWidth = 1,
}: {
  modifier?: ModifierImpl;
  size: Dp;
  shape: ShapeType;
  borderColor: Color;
  borderWidth?: Dp;
}) {
  return <Spacer modifier={Modifier.size(size).border(borderWidth, borderColor, shape)} />;
});

// @Preview Preview_Circle omitted
// @Preview PreviewOutlined omitted
