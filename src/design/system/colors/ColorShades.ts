import type { Color } from '@ivy/compose/ui/graphics';

export interface ColorShades {
  readonly extraLight: Color;
  readonly light: Color;
  readonly kindaLight: Color;
  readonly primary: Color;
  readonly kindaDark: Color;
  readonly dark: Color;
  readonly extraDark: Color;
}

export function ColorShades(p: ColorShades): ColorShades {
  return p;
}
