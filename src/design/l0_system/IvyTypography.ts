import type { TextStyle } from '@ivy/compose/text';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface IvyTypography {
  readonly h1: TextStyle;
  readonly h2: TextStyle;
  readonly b1: TextStyle;
  readonly b2: TextStyle;
  readonly c: TextStyle;

  readonly nH1: TextStyle;
  readonly nH2: TextStyle;
  readonly nB1: TextStyle;
  readonly nB2: TextStyle;
  readonly nC: TextStyle;
}
