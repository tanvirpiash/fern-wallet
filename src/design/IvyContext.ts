import { Theme } from '@ivy/base/legacy/Theme';
import { mutableStateOf } from '@ivy/compose/runtime';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';

/** @deprecated Legacy code. Don't use it, please. */
export abstract class IvyContext {
  private readonly _theme = mutableStateOf<Theme>(Theme.LIGHT);

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  get theme(): Theme {
    return this._theme.value;
  }

  private _screenWidth = -1;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  get screenWidth(): number {
    if (this._screenWidth > 0) return this._screenWidth;
    else throw new IllegalStateException('screenWidth not initialized');
  }

  set screenWidth(value: number) {
    this._screenWidth = value;
  }

  private _screenHeight = -1;

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  get screenHeight(): number {
    if (this._screenHeight > 0) return this._screenHeight;
    else throw new IllegalStateException('screenHeight not initialized');
  }

  set screenHeight(value: number) {
    this._screenHeight = value;
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  switchTheme(theme: Theme): void {
    this._theme.value = theme;
  }
}
