import type { Density } from '@ivy/compose/platform';
import { Brush, Color, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';
import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Gradient as DesignGradient } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const White = Color(0xfffafafa);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Black = Color(0xff111114);

// Primary
/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Ivy = Color(0xff6b4dff);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Blue = Color(0xff4cc3ff);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Green = Color(0xff14cc9e);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Orange = Color(0xfff29f30);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Red = Color(0xffff4060);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Red3 = Color(0xffff4ca6);

// Light
/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyLight = Color(0xffd5ccff);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GreenLight = Color(0xffaaf2e0);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const OrangeLight = Color(0xffffdeb3);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const RedLight = Color(0xffffccd5);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Red3Light = Color(0xffffcce6);

// Dark
/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyDark = Color(0xff352680);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Purple1Dark = Color(0xff622680);

export const Purple = Color(0xffa020f0);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GreenDark = Color(0xff0a664f);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const OrangeDark = Color(0xff734b17);
// --------------------------------------------------------------------------------------------------

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const MediumBlack = Color(0xff2b2c2d);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Gray = Color(0xff939199);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const MediumWhite = Color(0xffefeef0);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Transparent = Color(0x00000000);

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GradientRed = Gradient({ startColor: Red, endColor: Color(0xffff99ab) });

export const GradientPurple = Gradient({ startColor: Purple, endColor: Color(0xffed3ef7) });

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GradientGreen = Gradient({ startColor: Green, endColor: Color(0xff49f2c8) });

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GradientOrangeRevert = Gradient({ startColor: Color(0xfff2cd9e), endColor: Orange });

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const GradientIvy = Gradient({ startColor: Ivy, endColor: Color(0xffaa99ff) });

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    gradientCutBackgroundTop(pure: ComposeColor, density: Density, endY?: Dp): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    gradientCutBackgroundBottom(pure: ComposeColor, paddingBottom: Dp): ModifierImpl;
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
ModifierImpl.prototype.gradientCutBackgroundTop = function gradientCutBackgroundTop(
  this: ModifierImpl,
  pure: ComposeColor,
  density: Density,
  endY: Dp = 32,
): ModifierImpl {
  return this.background(
    Brush.verticalGradient([Transparent, pure], 0, density.toPx(endY)),
  ).padding({ top: 16 });
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
ModifierImpl.prototype.gradientCutBackgroundBottom = function gradientCutBackgroundBottom(
  this: ModifierImpl,
  pure: ComposeColor,
  paddingBottom: Dp,
): ModifierImpl {
  return this.background(Brush.verticalGradient([pure, Transparent])).padding({ bottom: paddingBottom });
};

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function pureBlur(): ComposeColor {
  return UI.colors.pure.copy({ alpha: 0.95 });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function mediumBlur(): ComposeColor {
  return UI.colors.medium.copy({ alpha: 0.95 });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function gradientExpenses(): Gradient {
  return Gradient({ startColor: UI.colors.pureInverse, endColor: UI.colors.gray });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface Gradient {
  readonly startColor: ComposeColor;
  readonly endColor: ComposeColor;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function Gradient(p: Gradient): Gradient {
  return p;
}

// companion object
export namespace Gradient {
  /**
   * `from(gradient: com.ivy.design.l0_system.Gradient)` / `from(startColor: Int, endColor: Int?)`
   * @deprecated Old design system. Use `:ivy-design` and Material3
   */
  export function from(gradientOrStartColor: DesignGradient | number, endColor?: number | null): Gradient {
    if (typeof gradientOrStartColor !== 'number') {
      const gradient = gradientOrStartColor;
      return Gradient({ startColor: gradient.startColor, endColor: gradient.endColor });
    }
    const startColor = gradientOrStartColor;
    return Gradient({
      startColor: toComposeColor(startColor),
      endColor: toComposeColor(endColor ?? startColor),
    });
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export function solid(color: ComposeColor): Gradient {
    return Gradient({ startColor: color, endColor: color });
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export function black(): Gradient {
    return Gradient({ startColor: UI.colors.gray, endColor: UI.colors.pureInverse });
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function asHorizontalBrush(self: Gradient): Brush {
  return Brush.horizontalGradient([self.startColor, self.endColor]);
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function asVerticalBrush(self: Gradient): Brush {
  return Brush.verticalGradient([self.startColor, self.endColor]);
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function findContrastTextColor(backgroundColor: ComposeColor): ComposeColor {
  return isDarkColor(backgroundColor.toArgb()) ? White : Black;
}

/**
 * `isDarkColor(color: Color)` / `isDarkColor(@ColorInt color: Int)`
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export function isDarkColor(color: ComposeColor | number): boolean {
  if (typeof color !== 'number') {
    return isDarkColor(color.toArgb());
  }
  // ColorUtils.calculateLuminance(color) == relative sRGB luminance
  return Color(color).luminance() <= 0.5;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function dynamicContrast(self: ComposeColor): ComposeColor {
  const pickedColor = toHSVSpec(self);

  if (pickedColor.s >= 0.5 && pickedColor.v >= 0.4) {
    // Primary
    return isDarkColor(self) ? lighten(self) : darken(self);
  } else if (pickedColor.s <= 0.5 && pickedColor.v >= 0.8) {
    // Light
    return darken(self);
  } else if (pickedColor.s >= 0.1 && pickedColor.v <= 0.6) {
    // Dark
    return lighten(self);
  } else {
    return isDarkColor(self) ? lighten(self) : darken(self);
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function lighten(self: ComposeColor): ComposeColor {
  return hsv(self, { s: 0.3, v: 1 });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function darken(self: ComposeColor): ComposeColor {
  return hsv(self, { s: 0.6, v: 0.5 });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function toHSVSpec(self: ComposeColor): HSVSpec {
  const color: number = self.toArgb();
  const hsv = colorToHSV(color);
  return HSVSpec({ h: hsv[0], s: hsv[1], v: hsv[2] });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface HSVSpec {
  readonly h: number;
  readonly s: number;
  readonly v: number;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function HSVSpec(p: HSVSpec): HSVSpec {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function hsv(self: ComposeColor, p: { h?: number | null; s: number; v: number }): ComposeColor {
  const color: number = self.toArgb();
  const hsv = colorToHSV(color);

  if (p.h != null) {
    hsv[0] = p.h;
  }

  hsv[1] = p.s;
  hsv[2] = p.v;

  return Color(HSVToColor(hsv));
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function toComposeColor(self: number): ComposeColor {
  return Color(self);
}

// NOTE(port): `android.graphics.Color.colorToHSV` / `HSVToColor` are not in the runtime
// (`@ivy/compose/ui/graphics` `AndroidColor`); ported here from Skia's SkRGBToHSV / SkHSVToColor.
function colorToHSV(argb: number): [number, number, number] {
  const r = (argb >>> 16) & 0xff;
  const g = (argb >>> 8) & 0xff;
  const b = argb & 0xff;
  const min = Math.min(r, g, b);
  const max = Math.max(r, g, b);
  const v = max / 255;
  const delta = max - min;
  if (delta === 0) return [0, 0, v];
  const s = delta / max;
  let h: number;
  if (r === max) h = (g - b) / delta;
  else if (g === max) h = 2 + (b - r) / delta;
  else h = 4 + (r - g) / delta;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, v];
}

function HSVToColor(hsv: readonly number[]): number {
  const s = Math.max(0, Math.min(1, hsv[1]));
  const v = Math.max(0, Math.min(1, hsv[2]));
  const vScaled = Math.round(v * 255);
  if (s <= 0) {
    return ((0xff << 24) | (vScaled << 16) | (vScaled << 8) | vScaled) | 0;
  }
  const hx = hsv[0] < 0 || hsv[0] >= 360 ? 0 : hsv[0] / 60;
  const w = Math.floor(hx);
  const f = hx - w;
  const p = Math.round((1 - s) * v * 255);
  const q = Math.round((1 - s * f) * v * 255);
  const t = Math.round((1 - s * (1 - f)) * v * 255);
  let r: number;
  let g: number;
  let b: number;
  switch (w) {
    case 0:
      [r, g, b] = [vScaled, t, p];
      break;
    case 1:
      [r, g, b] = [q, vScaled, p];
      break;
    case 2:
      [r, g, b] = [p, vScaled, t];
      break;
    case 3:
      [r, g, b] = [p, q, vScaled];
      break;
    case 4:
      [r, g, b] = [t, p, vScaled];
      break;
    default:
      [r, g, b] = [vScaled, p, q];
      break;
  }
  return ((0xff << 24) | (r << 16) | (g << 8) | b) | 0;
}
