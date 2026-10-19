import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Dp } from '@ivy/compose/ui/graphics';
import { IvyPadding } from '@ivy/design/l1_buildingBlocks/data/IvyPadding';

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    ivyPadding(ivyPadding: IvyPadding): ModifierImpl;
  }
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `fun Modifier.ivyPadding` -> `ModifierImpl.prototype.ivyPadding`; callers `import '@ivy/design/utils/Padding';`.
 */
ModifierImpl.prototype.ivyPadding = function ivyPadding(this: ModifierImpl, ivyPadding: IvyPadding): ModifierImpl {
  return this.padding({
    top: ivyPadding.top ?? 0,
    bottom: ivyPadding.bottom ?? 0,
    start: ivyPadding.start ?? 0,
    end: ivyPadding.end ?? 0,
  });
};

/**
 * NOTE(port): the three Kotlin `padding(…)` overloads (top/start/end/bottom, horizontal/vertical, all) are
 * always called with named arguments; one function dispatches on the given keys:
 *   padding(horizontal = 24.dp, vertical = 12.dp) -> padding({ horizontal: 24, vertical: 12 })
 *   padding(all = 8.dp)                           -> padding({ all: 8 })
 */
export function padding(p: { top?: Dp | null; start?: Dp | null; end?: Dp | null; bottom?: Dp | null }): IvyPadding;
export function padding(p: { horizontal?: Dp | null; vertical?: Dp | null }): IvyPadding;
export function padding(p: { all?: Dp | null }): IvyPadding;
export function padding(
  p: { top?: Dp | null; start?: Dp | null; end?: Dp | null; bottom?: Dp | null } & {
    horizontal?: Dp | null;
    vertical?: Dp | null;
  } & { all?: Dp | null },
): IvyPadding {
  if ('all' in p) {
    const all = p.all ?? null;
    return IvyPadding({
      top: all,
      bottom: all,
      start: all,
      end: all,
    });
  }
  if ('horizontal' in p || 'vertical' in p) {
    const horizontal = p.horizontal ?? null;
    const vertical = p.vertical ?? null;
    return IvyPadding({
      top: vertical,
      bottom: vertical,
      start: horizontal,
      end: horizontal,
    });
  }
  return IvyPadding({
    top: p.top ?? null,
    bottom: p.bottom ?? null,
    start: p.start ?? null,
    end: p.end ?? null,
  });
}
