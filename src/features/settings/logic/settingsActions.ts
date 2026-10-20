/**
 * Settings screen actions (Kotlin `SettingsViewModel`). The settings row (currency, name, theme) is written here;
 * backup / CSV export and "delete all data" still run the legacy use cases (`runLegacy`) — the backup and CSV formats
 * are theirs.
 */
import { DateTimeFormatter, LocalDateTime } from '@js-joda/core';
import * as Effect from 'effect/Effect';
import { createFile, shareFile } from '@ivy/core/files';
import { runLegacy } from '@ivy/core/legacy';
import { currencyCode } from '@ivy/core/money/currency';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { appRuntime } from '@ivy/di/AppRuntime';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { syncExchangeRates } from '@ivy/features/exchange-rates/logic/syncExchangeRates';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { LogoutLogic } from '@ivy/legacy/LogoutLogic';
import { UpdateStartDayOfMonthAct } from '@ivy/wallet/domain/action/global/UpdateStartDayOfMonthAct';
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
  // the running theme still lives in the legacy app context (drives `FernRoot`)
  appRuntime().runSync(IvyWalletCtx.Tag).switchTheme(theme);
  return theme;
}

/** 1..31; also re-initializes the selected period (legacy app context). Invalid days are ignored. */
export async function setStartDayOfMonth(startDay: number): Promise<void> {
  await runLegacy(
    Effect.gen(function* () {
      const act = yield* UpdateStartDayOfMonthAct.Tag;
      return yield* act.invoke(startDay);
    }),
  );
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

/** The app lock and the transaction reminder follow these settings on their own. */
export function setToggle(toggle: keyof SettingsToggles, value: boolean): void {
  prefs.setBoolean(TOGGLE_KEYS[toggle], value);
}

/** `yyyyMMdd-HHmm`, local time (Kotlin `timeNowUTC().getISOFormattedDateTime()`). */
function fileTimestamp(): string {
  return LocalDateTime.now().format(DateTimeFormatter.ofPattern('yyyyMMdd-HHmm'));
}

/** Kotlin's "create document" launcher asked for this type for every file (CSV and zip). */
const CREATE_FILE_MIME_TYPE = 'application/csv';

/** Lets the user create a CSV file with every transaction, then shares it. */
export async function exportToCsv(): Promise<void> {
  const uri = await createFile(`IvyWalletExport_${fileTimestamp()}.csv`, CREATE_FILE_MIME_TYPE);
  if (uri == null) return;
  // Kotlin ignores a failed write and shares the file anyway
  await runLegacy(
    Effect.gen(function* () {
      const useCase = yield* ExportCsvUseCase.Tag;
      return yield* useCase.exportToFile(uri);
    }),
  );
  await shareFile(uri, 'text/csv');
}

/**
 * Lets the user create a backup zip (Ivy backup format), marks the backup as done, then shares it. `onProgress`
 * brackets the export itself (after the file was created).
 */
export async function backupData(onProgress: (exporting: boolean) => void): Promise<void> {
  const uri = await createFile(`IvyWalletBackup_${fileTimestamp()}.zip`, CREATE_FILE_MIME_TYPE);
  if (uri == null) return;
  onProgress(true);
  try {
    await runLegacy(
      Effect.gen(function* () {
        const useCase = yield* BackupDataUseCase.Tag;
        yield* useCase.exportToFile(uri);
      }),
    );
  } finally {
    onProgress(false);
  }
  prefs.setBoolean(PrefKey.dataBackupCompleted, true);
  appRuntime().runSync(IvyWalletCtx.Tag).dataBackupCompleted = true;
  await shareFile(uri, 'application/zip');
}

/** Deletes every table's rows and all settings; the app gate then goes back to the start (disclaimer). */
export async function deleteAllUserData(): Promise<void> {
  await runLegacy(
    Effect.gen(function* () {
      const logic = yield* LogoutLogic.Tag;
      yield* logic.logout();
    }),
  );
}
