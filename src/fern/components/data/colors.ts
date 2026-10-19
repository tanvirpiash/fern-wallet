/**
 * The user-color palette offered for accounts, categories and loans — the same values as the Kotlin
 * `IVY_COLOR_PICKER_COLORS_FREE` + `IVY_COLOR_PICKER_COLORS_PREMIUM`, as signed ARGB ints (`Color.toArgb()`), so a
 * picked value is stored exactly like the Kotlin app stored it.
 */

/** `0xAARRGGBB` → signed 32-bit int (what `Color.toArgb()` returns). */
function argb(v: number): number {
  return v | 0;
}

export interface ColorSection {
  readonly title: string;
  readonly colors: readonly number[];
}

/** The Kotlin default for new accounts/categories (`Ivy`). */
export const DEFAULT_ITEM_COLOR: number = argb(0xff6b4dff);

export const COLOR_SECTIONS: readonly ColorSection[] = [
  {
    title: 'Primary',
    colors: [
      0xff6b4dff, 0xffc34cff, 0xffff4cff, 0xff4cc3ff, 0xff45e6e6, 0xff457be6, 0xff14cc9e, 0xff45e67b, 0xff96e645,
      0xffc7e62e, 0xffffee33, 0xfff29f30, 0xffe67b45, 0xffffc34c, 0xffff4060, 0xffe62e2e, 0xffff4ca6,
    ].map(argb),
  },
  {
    title: 'Light',
    colors: [
      0xffd5ccff, 0xffeeccff, 0xffffbfff, 0xffb3e6ff, 0xffb3ffff, 0xffccddff, 0xffaaf2e0, 0xff99ffbb, 0xffccff99,
      0xffeeff99, 0xfffff799, 0xffffdeb3, 0xffffccb3, 0xffffdc99, 0xffffccd5, 0xffffb3b3, 0xffffcce6,
    ].map(argb),
  },
  {
    title: 'Dark',
    colors: [
      0xff352680, 0xff622680, 0xff802680, 0xff266280, 0xff227373, 0xff223d73, 0xff0a664f, 0xff22733d, 0xff66804d,
      0xff637317, 0xff807719, 0xff734b17, 0xff66371f, 0xff806226, 0xff801919, 0xff802030, 0xff802653,
    ].map(argb),
  },
];

/** Every palette color, in picker order. */
export const ALL_ITEM_COLORS: readonly number[] = COLOR_SECTIONS.flatMap((s) => s.colors);

/** ARGB equality that ignores signed/unsigned representation (`0xff…` vs `toArgb()`). */
export function sameArgb(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null || b == null) return false;
  return a >>> 0 === b >>> 0;
}
