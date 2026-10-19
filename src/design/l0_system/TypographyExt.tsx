/**
 * NOTE(port): cross-unit contract (PORTING.md "Prototype-augmented extensions"). Legacy UI calls these
 * extensions on every text style (`UI.typo.b1.style(color = …)`), so besides the plain functions they are
 * added as methods to `TextStyle` (module augmentation of `@ivy/compose/text`):
 *
 *   UI.typo.b1.style(color = c, textAlign = TextAlign.Center) -> UI.typo.b1.style({ color: c, textAlign: TextAlign.Center })
 *   UI.typo.b1.colorAs(c)                                      -> UI.typo.b1.colorAs(c)
 *
 * Callers must side-effect import this file: `import '@ivy/design/l0_system/TypographyExt';`
 */
import { FontWeight, TextAlign, TextStyle } from '@ivy/compose/text';
import type { Color } from '@ivy/compose/ui/graphics';
import { UI } from './IvyTheme';

export interface TypographyStyleParams {
  color?: Color;
  fontWeight?: FontWeight;
  textAlign?: TextAlign;
}

declare module '@ivy/compose/text' {
  interface TextStyle {
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    colorAs(color: Color): TextStyle;
    /**
     * @deprecated Old design system. Use `:ivy-design` and Material3
     * `@Composable` — the default `color` reads `UI.colors.pureInverse`, so call it during render.
     */
    style(p?: TypographyStyleParams): TextStyle;
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function colorAs(self: TextStyle, color: Color): TextStyle {
  return self.copy({ color: color });
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function style(self: TextStyle, p: TypographyStyleParams = {}): TextStyle {
  const color = p.color ?? UI.colors.pureInverse;
  const fontWeight = p.fontWeight ?? FontWeight.Bold;
  const textAlign = p.textAlign ?? TextAlign.Start;
  return self.copy({
    color: color,
    fontWeight: fontWeight,
    textAlign: textAlign,
  });
}

TextStyle.prototype.colorAs = function colorAsMethod(this: TextStyle, color: Color): TextStyle {
  return colorAs(this, color);
};

TextStyle.prototype.style = function styleMethod(this: TextStyle, p: TypographyStyleParams = {}): TextStyle {
  return style(this, p);
};
