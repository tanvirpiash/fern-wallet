import type { Theme } from '@ivy/base/legacy/Theme';
import type { IvyContext } from '@ivy/design/IvyContext';
import type { IvyColors } from '@ivy/design/l0_system/IvyColors';
import type { IvyShapes } from '@ivy/design/l0_system/IvyShapes';
import type { IvyTypography } from '@ivy/design/l0_system/IvyTypography';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface IvyDesign {
  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  context(): IvyContext;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  typography(): IvyTypography;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  colors(theme: Theme, isDarkModeEnabled: boolean): IvyColors;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  shapes(): IvyShapes;
}
