import type { Color } from '@ivy/compose/ui/graphics';
import {
  Blue,
  Blue2,
  Blue2Dark,
  Blue2Light,
  Blue3,
  Blue3Dark,
  Blue3Light,
  BlueDark,
  BlueLight,
  Green,
  Green2,
  Green2Dark,
  Green2Light,
  Green3,
  Green3Dark,
  Green3Light,
  Green4,
  Green4Dark,
  Green4Light,
  GreenDark,
  GreenLight,
  Ivy,
  IvyDark,
  IvyLight,
  Orange,
  Orange2,
  Orange2Dark,
  Orange2Light,
  Orange3,
  Orange3Dark,
  Orange3Light,
  OrangeDark,
  OrangeLight,
  Purple1,
  Purple1Dark,
  Purple1Light,
  Purple2,
  Purple2Dark,
  Purple2Light,
  Red,
  Red2,
  Red2Dark,
  Red2Light,
  Red3,
  Red3Dark,
  Red3Light,
  RedDark,
  RedLight,
  Yellow,
  YellowDark,
  YellowLight,
} from '@ivy/design/l0_system/Colors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IVY_COLOR_PICKER_COLORS_FREE: readonly Color[] = [
  // Primary
  Ivy, Purple1, Purple2, Blue, Blue2, Blue3,
  Green, Green2, Green3, Green4, Yellow,
  Orange, Orange2, Orange3, Red, Red2, Red3,
];

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IVY_COLOR_PICKER_COLORS_PREMIUM: readonly Color[] = [
  // Light
  IvyLight, Purple1Light, Purple2Light, BlueLight, Blue2Light, Blue3Light,
  GreenLight, Green2Light, Green3Light, Green4Light, YellowLight,
  OrangeLight, Orange2Light, Orange3Light, RedLight, Red2Light, Red3Light,

  // Dark
  IvyDark, Purple1Dark, Purple2Dark, BlueDark, Blue2Dark, Blue3Dark,
  GreenDark, Green2Dark, Green3Dark, Green4Dark, YellowDark,
  OrangeDark, Orange2Dark, Orange3Dark, RedDark, Red2Dark, Red3Dark,
];
