import type { Color } from '@ivy/compose/ui/graphics';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface IvyColors {
  readonly pure: Color;
  readonly pureInverse: Color;

  readonly gray: Color;
  readonly medium: Color;
  readonly mediumInverse: Color;

  readonly primary: Color;
  readonly primary1: Color;

  readonly green: Color;
  readonly green1: Color;

  readonly orange: Color;
  readonly orange1: Color;

  readonly red: Color;
  readonly red1: Color;
  readonly red1Inverse: Color;

  readonly isLight: boolean;
}
