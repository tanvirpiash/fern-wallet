/**
 * Settings screen state: the settings row (currency, name, theme), the switches, the start day of the month and the
 * time zone (stored settings), the export progress; the actions of `logic/settingsActions` / `logic/timeZones`.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import * as Application from 'expo-application';
import { useState } from 'react';
import { findFirst, SETTINGS_TABLE, Theme } from '../data/settings';
import {
  backupData,
  deleteAllUserData,
  exportToCsv,
  readStartDayOfMonth,
  readToggles,
  setCurrency,
  setName,
  setLockApp,
  setStartDayOfMonth,
  setToggle,
  switchTheme,
  type SettingsToggles,
} from '../logic/settingsActions';
import { readTimeZoneChoice, setTimeZone } from '../logic/timeZones';
import { PrefKey } from '@fern/core/storage/prefs';
import { actionFailed } from '@fern/core/failures';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const SETTINGS_TOGGLES_SETTINGS: readonly string[] = [
  PrefKey.lockApp,
  PrefKey.showNotifications,
  PrefKey.hideCurrentBalance,
  PrefKey.hideIncome,
  PrefKey.transfersAsIncomeExpense,
];
/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const START_DAY_SETTINGS: readonly string[] = [PrefKey.startDateOfMonth];
/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const TIME_ZONE_SETTINGS: readonly string[] = [PrefKey.timeZone];

/** A failed user action: logged and shown ("That didn't work"), like Home's. */
const logFailure = (what: string): ((e: unknown) => void) => actionFailed(`settings ${what}`);

/** `versionName (versionCode)` */
export function appVersionLabel(): string {
  return `${Application.nativeApplicationVersion ?? ''} (${Number(Application.nativeBuildVersion ?? 0)})`;
}

export function useSettingsScreen() {
  const settings = useScreenQuery({
    queryKey: ['settings'],
    meta: { tables: [SETTINGS_TABLE] },
    queryFn: () => findFirst(),
  }).data;
  const toggles = useScreenQuery({
    queryKey: ['settingsToggles'],
    meta: { settings: SETTINGS_TOGGLES_SETTINGS },
    queryFn: readToggles,
  }).data;
  const startDateOfMonth = useScreenQuery({
    queryKey: ['startDayOfMonth'],
    meta: { settings: START_DAY_SETTINGS },
    queryFn: readStartDayOfMonth,
  }).data;
  const timeZone = useScreenQuery({
    queryKey: ['timeZone'],
    meta: { settings: TIME_ZONE_SETTINGS },
    queryFn: () => readTimeZoneChoice(),
  }).data;
  const [exporting, setExporting] = useState(false);

  return {
    currencyCode: settings?.currency ?? '',
    name: settings?.name ?? '',
    currentTheme: settings?.theme ?? Theme.AUTO,
    toggles: toggles ?? {
      lockApp: false,
      showNotifications: true,
      hideCurrentBalance: false,
      hideIncome: false,
      treatTransfersAsIncomeExpense: false,
    },
    startDateOfMonth: startDateOfMonth ?? 1,
    /** the "Time zone" setting and its texts (null while loading) */
    timeZone: timeZone ?? null,
    /** the backup is being written */
    exporting,
    versionLabel: appVersionLabel(),

    setCurrency: (newCurrency: string) => void setCurrency(newCurrency).catch(logFailure('set currency')),
    setName: (newName: string) => void setName(newName).catch(logFailure('set name')),
    switchTheme: () => void switchTheme().catch(logFailure('switch theme')),
    setStartDayOfMonth: (day: number) => setStartDayOfMonth(day),
    /** an IANA id, or null = follow the device */
    setTimeZone: (id: string | null) => setTimeZone(id),
    setToggle: (toggle: keyof SettingsToggles, value: boolean) =>
      toggle === 'lockApp' ? void setLockApp(value).catch(logFailure('lock app')) : setToggle(toggle, value),
    // one export at a time: the progress dialog covers the screen while one runs
    exportToCsv: () => {
      if (!exporting) void exportToCsv(setExporting).catch(logFailure('CSV export'));
    },
    backupData: () => {
      if (!exporting) void backupData(setExporting).catch(logFailure('backup'));
    },
    deleteAllUserData: () => void deleteAllUserData().catch(logFailure('delete all data')),
  };
}
