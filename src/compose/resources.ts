/**
 * androidx.compose.ui.res: `stringResource(R.string.x, args)` → `t()` (`@ivy/core/i18n`); `painterResource`.
 */
import type { StringResId } from '@ivy/android/content/Context';
import { getString } from '@ivy/android/content/Context';

export { painterResource } from './image';

/** `stringResource(id = R.string.x, formatArgs…)` */
export function stringResource(id: StringResId, ...formatArgs: unknown[]): string {
  return getString(id, ...formatArgs);
}
