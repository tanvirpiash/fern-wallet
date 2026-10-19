import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import type { Color, Dp, Shape } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/utils/Compose';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DividerH = composable(function DividerH({
  size = DividerSize.FillMax({ padding: 16 }),
  width = 1,
  color,
  shape,
}: {
  size?: DividerSize;
  width?: Dp;
  color?: Color;
  shape?: Shape;
}) {
  const color_ = color ?? UI.colors.gray;
  const shape_ = shape ?? UI.shapes.rFull;
  return (
    <Spacer
      modifier={Modifier.thenWhen(function (this: ModifierImpl) {
        switch (size._tag) {
          case 'FillMax':
            return this.fillMaxWidth().padding({ horizontal: size.padding });
          case 'Fixed':
            return this.width(size.size);
        }
      })
        .height(width)
        .background(color_, shape_)}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DividerV = composable(function DividerV({
  size = DividerSize.FillMax({ padding: 16 }),
  width = 1,
  color,
  shape,
}: {
  size?: DividerSize;
  width?: Dp;
  color?: Color;
  shape?: Shape;
}) {
  const color_ = color ?? UI.colors.gray;
  const shape_ = shape ?? UI.shapes.rFull;
  return (
    <Spacer
      modifier={Modifier.thenWhen(function (this: ModifierImpl) {
        switch (size._tag) {
          case 'FillMax':
            return this.fillMaxHeight().padding({ vertical: size.padding });
          case 'Fixed':
            return this.height(size.size);
        }
      })
        .width(width)
        .background(color_, shape_)}
    />
  );
});

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `RowScope.DividerW` — the receiver is dropped; `height` is unused, like in Kotlin.
 */
export const DividerW = composable(function DividerW({
  weight = 1,
  color,
  shape,
}: {
  weight?: number;
  height?: Dp;
  color?: Color;
  shape?: Shape;
}) {
  const color_ = color ?? UI.colors.gray;
  const shape_ = shape ?? UI.shapes.rFull;
  return <Divider modifier={Modifier.weight(weight).height(1)} color={color_} shape={shape_} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Divider = composable(function Divider({
  modifier = Modifier,
  color,
  shape,
}: {
  modifier?: ModifierImpl;
  color?: Color;
  shape?: Shape;
}) {
  const color_ = color ?? UI.colors.gray;
  const shape_ = shape ?? UI.shapes.rFull;
  return <Spacer modifier={modifier.background(color_, shape_)} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export type DividerSize = DividerSize.Fixed | DividerSize.FillMax;

export namespace DividerSize {
  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export interface Fixed {
    readonly _tag: 'Fixed';
    readonly size: Dp;
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export function Fixed(p: Omit<Fixed, '_tag'>): Fixed {
    return { _tag: 'Fixed', ...p };
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export interface FillMax {
    readonly _tag: 'FillMax';
    readonly padding: Dp;
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export function FillMax(p: Omit<FillMax, '_tag'>): FillMax {
    return { _tag: 'FillMax', ...p };
  }
}

// @Preview PreviewHorizontalDivider_fillMax omitted
// @Preview PreviewHorizontalDivider_fixed omitted
// @Preview PreviewVerticalDivider_fillMax omitted
// @Preview PreviewVerticalDivider_fixed omitted
// @Preview PreviewDivider omitted
