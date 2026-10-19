import type { Dp } from '@ivy/compose/ui/graphics';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface IvyPadding {
  readonly top: Dp | null;
  readonly bottom: Dp | null;
  readonly start: Dp | null;
  readonly end: Dp | null;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function IvyPadding(p: IvyPadding): IvyPadding {
  return p;
}
