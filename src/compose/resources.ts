/**
 * androidx.compose.ui.res: `stringResource(R.string.x, args)` / `painterResource` (re-exported).
 */
import { getString, type StringResId } from '@ivy/android/content/Context';

export { painterResource } from './image';

/** `stringResource(id = R.string.x, formatArgs…)` */
export function stringResource(id: StringResId, ...formatArgs: unknown[]): string {
  return getString(id, ...formatArgs);
}
