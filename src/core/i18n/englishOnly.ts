/**
 * Fern-only (user decision 2026-10-19: the app's only language is English). Imported first by `index.ts`,
 * so it runs before any module reads `Locale.getDefault()`, on every start (UI and headless).
 *
 * The default locale becomes English with the device's region: texts, month and day names are English, while the
 * region still drives the default currency (`Currency.getInstance(Locale.getDefault())`). Every currency stays
 * selectable — the currency list doesn't depend on the locale.
 */
import { Locale } from '@fern/core/i18n/locale';

const device = Locale.getDefault();
Locale.setDefault(new Locale('en', device.country, device.currency));
