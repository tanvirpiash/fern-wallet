/**
 * Settings screen actions (Kotlin `SettingsViewModel`). The settings row (currency, name, theme) is written here;
 * backup / CSV export go through `features/backup`; "delete all data" is `logout`.
 */
import { setDataBackupCompleted, setTheme, updateStartDayOfMonth } from '@fern/core/appContext';
import { createFile, shareFile } from '@fern/core/files';
import { t } from '@fern/core/i18n';
import { currencyCode } from '@fern/core/money/currency';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { fileTimestampNow } from '@fern/core/time/format';
import { showToast } from '@fern/core/toast';
import { confirmEnableAppLock } from '@fern/features/app-lock/appLock';
import { exportBackup } from '@fern/features/backup/logic/backup';
import { exportCsvToFile } from '@fern/features/backup/logic/csvExport';
import { syncExchangeRates } from '@fern/features/exchange-rates/logic/syncExchangeRates';
import { requestNotificationPermission } from '@fern/features/reminder/transactionReminder';
import { findFirst, save, Theme } from '../data/settings';
import { logout } from './logout';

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

/** Saves the base currency, then syncs the exchange rates for it (a failing sync keeps the stored rates). */
export async function setCurrency(newCurrency: string): Promise<void> {
  await save({ ...(await findFirst()), currency: newCurrency });
  const code = currencyCode(newCurrency);
  if (code != null) await syncExchangeRates(code).catch(() => undefined);
}

/** Saves the name as typed (no trim). */
export async function setName(newName: string): Promise<void> {
  await save({ ...(await findFirst()), name: newName });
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

/** 1..31; also restarts the selected period at the current month (app context). Invalid days are ignored. */
export function setStartDayOfMonth(startDay: number): void {
  updateStartDayOfMonth(startDay);
}

export function readStartDayOfMonth(): number {
  return prefs.getInt(PrefKey.startDateOfMonth, 1);
}

export interface SettingsToggles {
  readonly lockApp: boolean;
  readonly showNotifications: boolean;
  readonly hideCurrentBalance: boolean;
  readonly hideIncome: boolean;
  readonly treatTransfersAsIncomeExpense: boolean;
}

const TOGGLE_KEYS: Record<keyof SettingsToggles, string> = {
  lockApp: PrefKey.lockApp,
  showNotifications: PrefKey.showNotifications,
  hideCurrentBalance: PrefKey.hideCurrentBalance,
  hideIncome: PrefKey.hideIncome,
  treatTransfersAsIncomeExpense: PrefKey.transfersAsIncomeExpense,
};

export function readToggles(): SettingsToggles {
  return {
    lockApp: prefs.getBoolean(PrefKey.lockApp, false),
    showNotifications: prefs.getBoolean(PrefKey.showNotifications, true),
    hideCurrentBalance: prefs.getBoolean(PrefKey.hideCurrentBalance, false),
    hideIncome: prefs.getBoolean(PrefKey.hideIncome, false),
    treatTransfersAsIncomeExpense: prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false),
  };
}

/**
 * The app lock and the transaction reminder follow these settings on their own. Turning notifications on asks for
 * the notification permission when it isn't granted yet (Android 13+).
 */
export function setToggle(toggle: keyof SettingsToggles, value: boolean): void {
  prefs.setBoolean(TOGGLE_KEYS[toggle], value);
  if (toggle === 'showNotifications' && value) {
    requestNotificationPermission().catch((e: unknown) => console.warn('[settings] permission request failed', e));
  }
}

let confirmingLock = false;

/**
 * "Lock app": turning it on needs the fingerprint / device credential first (stays off when cancelled; a device
 * without a screen lock gets a hint instead). Turning it off doesn't ask.
 */
export async function setLockApp(enabled: boolean): Promise<void> {
  if (!enabled) {
    setToggle('lockApp', false);
    return;
  }
  if (confirmingLock) return;
  confirmingLock = true;
  try {
    const result = await confirmEnableAppLock();
    if (result === 'confirmed') setToggle('lockApp', true);
    else if (result === 'no-device-lock') showToast(t('lock_app_needs_device_lock'));
  } finally {
    confirmingLock = false;
  }
}

/** Kotlin's "create document" launcher asked for this type for every file (CSV and zip). */
const CREATE_FILE_MIME_TYPE = 'application/csv';

/**
 * Lets the user create a CSV file with every transaction, then shares it. `onProgress` brackets the export (like
 * `backupData`: a progress dialog, no second export meanwhile). A failed write says so and shares nothing (Kotlin
 * ignored it and shared the empty file).
 */
export async function exportToCsv(onProgress: (exporting: boolean) => void = () => undefined): Promise<void> {
  const file = await createFile(`FernWalletExport_${fileTimestampNow()}.csv`, CREATE_FILE_MIME_TYPE);
  if (file == null) return;
  onProgress(true);
  let written: boolean;
  try {
    written = await exportCsvToFile(file.uri);
  } finally {
    onProgress(false);
  }
  if (!written) {
    showToast(t('export_failed', t('export_write_failed')));
    return;
  }
  await shareFile(file, 'text/csv');
}

/**
 * Lets the user create a backup zip (the backup format), marks the backup as done, then shares it. `onProgress`
 * brackets the export itself (after the file was created). A failed export shows a message (no "done", no share).
 */
export async function backupData(onProgress: (exporting: boolean) => void): Promise<void> {
  const file = await createFile(`FernWalletBackup_${fileTimestampNow()}.zip`, CREATE_FILE_MIME_TYPE);
  if (file == null) return;
  onProgress(true);
  try {
    await exportBackup(file.uri);
  } catch (e) {
    // a backup that silently didn't happen is the worst outcome: say so (Kotlin only logged it)
    console.warn('[backup] export failed', e);
    showToast(t('export_failed', e instanceof Error && e.message !== '' ? e.message : String(e)));
    return;
  } finally {
    onProgress(false);
  }
  prefs.setBoolean(PrefKey.dataBackupCompleted, true);
  setDataBackupCompleted(true);
  await shareFile(file, 'application/zip');
}

/** Deletes every table's rows and all settings; the app gate then goes back to the start (disclaimer). */
export async function deleteAllUserData(): Promise<void> {
  await logout();
}
