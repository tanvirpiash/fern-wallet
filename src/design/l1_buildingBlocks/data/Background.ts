/**
 * NOTE(port): `fun Modifier.background(background: Background)` and `fun Modifier.clipBackground(…)` are added
 * to `ModifierImpl.prototype` (PORTING.md "Prototype-augmented extensions"). `background(Background)` is named
 * `backgroundOf(Background)` because it can't overload the runtime's `background(color | brush, shape?, alpha?)`.
 * Callers must `import '@ivy/design/l1_buildingBlocks/data/Background';`.
 */
import { type Brush, ComposeColor, type Color, type Dp, type Shape } from '@ivy/compose/ui/graphics';
import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import { asBrush } from '@ivy/design/l0_system/Colors';
import '@ivy/design/utils/Compose';
import '@ivy/design/utils/Padding';
import type { IvyPadding } from './IvyPadding';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export type Background = Background.Solid | Background.Outlined | Background.None;

export namespace Background {
  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export interface Solid {
    readonly _tag: 'Solid';
    readonly color: Brush;
    readonly shape: Shape;
    readonly padding: IvyPadding;
  }

  /**
   * @deprecated Old design system. Use `:ivy-design` and Material3
   * Also the secondary constructor `Solid(color: Color, shape, padding)` (`color.asBrush()`).
   */
  export function Solid(p: { color: Brush | Color; shape: Shape; padding: IvyPadding }): Solid {
    return {
      _tag: 'Solid',
      color: p.color instanceof ComposeColor ? asBrush(p.color) : p.color,
      shape: p.shape,
      padding: p.padding,
    };
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export interface Outlined {
    readonly _tag: 'Outlined';
    readonly color: Brush;
    readonly width: Dp;
    readonly shape: Shape;
    readonly padding: IvyPadding;
  }

  /**
   * @deprecated Old design system. Use `:ivy-design` and Material3
   * Also the secondary constructor `Outlined(color: Color, width = 1.dp, shape, padding)` (`color.asBrush()`).
   */
  export function Outlined(p: { color: Brush | Color; width?: Dp; shape: Shape; padding: IvyPadding }): Outlined {
    return {
      _tag: 'Outlined',
      color: p.color instanceof ComposeColor ? asBrush(p.color) : p.color,
      width: p.width ?? 1,
      shape: p.shape,
      padding: p.padding,
    };
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export interface None {
    readonly _tag: 'None';
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export const None: None = { _tag: 'None' };
}

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /**
     * @deprecated Old design system. Use `:ivy-design` and Material3
     * NOTE(port): Kotlin `Modifier.background(background: Background)`. It can't be an overload of the runtime's
     * `background(color | brush, …)` (TS rejects an augmented overload incompatible with the class implementation),
     * so it is named `backgroundOf`.
     */
    backgroundOf(background: Background): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    clipBackground(background: Background): ModifierImpl;
  }
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * `fun Modifier.background(background: Background)` -> `.backgroundOf(background)`.
 */
ModifierImpl.prototype.backgroundOf = function backgroundOf(this: ModifierImpl, background: Background): ModifierImpl {
  return this.thenWhen(function (this: ModifierImpl) {
    switch (background._tag) {
      case 'Solid':
        return this.background(background.color, background.shape).ivyPadding(background.padding);
      case 'Outlined':
        return this.border(background.width, background.color, background.shape).ivyPadding(background.padding);
      case 'None':
        return null;
    }
  });
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
ModifierImpl.prototype.clipBackground = function clipBackground(
  this: ModifierImpl,
  background: Background,
): ModifierImpl {
  return this.thenWhen(function (this: ModifierImpl) {
    switch (background._tag) {
      case 'Solid':
        return this.clip(background.shape);
      case 'Outlined':
        return this.clip(background.shape);
      case 'None':
        return null;
    }
  });
};
