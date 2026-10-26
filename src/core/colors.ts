/**
 * The colors the app's logic stores in the database (accounts / categories created by imports, onboarding and the
 * pseudo categories), as signed 32-bit ARGB ints like Kotlin's `Color.toArgb()` — the values of the Kotlin app's old
 * design system (its colors and color picker). The Fern UI has its own palette (`@fern/fern/ui`).
 */

/** ARGB `0xAARRGGBB` as Kotlin's signed `Int`. */
const argb = (hex: number): number => hex | 0;

export const ARGB_GREEN = argb(0xff14cc9e);
export const ARGB_INDIGO_DARK = argb(0xff352680);
export const ARGB_RED_LIGHT = argb(0xffffccd5);
export const ARGB_GRAY = argb(0xff939199);

/** The Kotlin free color-picker colors (indigo, purples, blues, greens, yellow, oranges, reds) — import colors. */
export const COLOR_PICKER_FREE_ARGB: readonly number[] = [
  argb(0xff6b4dff),
  argb(0xffc34cff),
  argb(0xffff4cff),
  argb(0xff4cc3ff),
  argb(0xff45e6e6),
  argb(0xff457be6),
  argb(0xff14cc9e),
  argb(0xff45e67b),
  argb(0xff96e645),
  argb(0xffc7e62e),
  argb(0xffffee33),
  argb(0xfff29f30),
  argb(0xffe67b45),
  argb(0xffffc34c),
  argb(0xffff4060),
  argb(0xffe62e2e),
  argb(0xffff4ca6),
];
