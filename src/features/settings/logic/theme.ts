/**
 * The theme row (Settings) and Home's theme switch. Its own module: Home imports it, and the rest of the settings
 * actions bring in backup, CSV export and Drive, which a start doesn't need.
 */
import { setTheme } from '@fern/core/appContext';
import { findFirst, save, Theme } from '../data/settings';

/** The theme after `theme` when the user taps the theme row. */
export function nextTheme(theme: Theme): Theme {
  switch (theme) {
    case Theme.LIGHT:
      return Theme.DARK;
    case Theme.DARK:
      return Theme.AMOLED_DARK;
    case Theme.AMOLED_DARK:
      return Theme.AUTO;
    case Theme.AUTO:
      return Theme.LIGHT;
  }
}

/**
 * Saves the next theme and applies it to the running app. Like the Kotlin `UpdateSettingsAct` (legacy model → new
 * entity), the obsolete sync columns are reset.
 */
export async function switchTheme(): Promise<Theme> {
  const settings = await findFirst();
  const theme = nextTheme(settings.theme);
  await save({ ...settings, theme, isSynced: false, isDeleted: false });
  // the running theme (drives `FernRoot`)
  setTheme(theme);
  return theme;
}
