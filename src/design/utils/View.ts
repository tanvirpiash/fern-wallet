import { PixelRatio } from 'react-native';
import type { Context } from '@ivy/android/content/Context';
import { roundToInt } from '@ivy/kotlin/math';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `Float.dpToPx` and `Int.dpToPx` share one function; `densityDpi / DENSITY_DEFAULT` = `PixelRatio.get()`.
 * The Int overload rounds (`roundToInt()`); pass `isInt = true` for it.
 */
export function dpToPx(self: number, _context: Context, isInt = false): number {
  const px = self * PixelRatio.get();
  return isInt ? roundToInt(px) : px;
}
