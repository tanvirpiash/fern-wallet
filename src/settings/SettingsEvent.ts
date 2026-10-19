import type { RootScreen } from '@ivy/domain/RootScreen';

export type SettingsEvent =
  | SettingsEvent.SetCurrency
  | SettingsEvent.SetName
  | SettingsEvent.ExportToCsv
  | SettingsEvent.BackupData
  | SettingsEvent.SwitchTheme
  | SettingsEvent.SetLockApp
  | SettingsEvent.SetShowNotifications
  | SettingsEvent.SetHideCurrentBalance
  | SettingsEvent.SetHideIncome
  | SettingsEvent.SetTransfersAsIncomeExpense
  | SettingsEvent.SetStartDateOfMonth
  | SettingsEvent.DeleteCloudUserData
  | SettingsEvent.DeleteAllUserData
  | SettingsEvent.SwitchLanguage;

export namespace SettingsEvent {
  export interface SetCurrency {
    readonly _tag: 'SetCurrency';
    readonly newCurrency: string;
  }

  export function SetCurrency(p: Omit<SetCurrency, '_tag'>): SetCurrency {
    return { _tag: 'SetCurrency', ...p };
  }

  export interface SetName {
    readonly _tag: 'SetName';
    readonly newName: string;
  }

  export function SetName(p: Omit<SetName, '_tag'>): SetName {
    return { _tag: 'SetName', ...p };
  }

  export interface ExportToCsv {
    readonly _tag: 'ExportToCsv';
    readonly rootScreen: RootScreen;
  }

  export function ExportToCsv(p: Omit<ExportToCsv, '_tag'>): ExportToCsv {
    return { _tag: 'ExportToCsv', ...p };
  }

  export interface BackupData {
    readonly _tag: 'BackupData';
    readonly rootScreen: RootScreen;
  }

  export function BackupData(p: Omit<BackupData, '_tag'>): BackupData {
    return { _tag: 'BackupData', ...p };
  }

  export interface SwitchTheme {
    readonly _tag: 'SwitchTheme';
  }

  export const SwitchTheme: SwitchTheme = { _tag: 'SwitchTheme' };

  export interface SetLockApp {
    readonly _tag: 'SetLockApp';
    readonly lockApp: boolean;
  }

  export function SetLockApp(p: Omit<SetLockApp, '_tag'>): SetLockApp {
    return { _tag: 'SetLockApp', ...p };
  }

  export interface SetShowNotifications {
    readonly _tag: 'SetShowNotifications';
    readonly showNotifications: boolean;
  }

  export function SetShowNotifications(p: Omit<SetShowNotifications, '_tag'>): SetShowNotifications {
    return { _tag: 'SetShowNotifications', ...p };
  }

  export interface SetHideCurrentBalance {
    readonly _tag: 'SetHideCurrentBalance';
    readonly hideCurrentBalance: boolean;
  }

  export function SetHideCurrentBalance(p: Omit<SetHideCurrentBalance, '_tag'>): SetHideCurrentBalance {
    return { _tag: 'SetHideCurrentBalance', ...p };
  }

  export interface SetHideIncome {
    readonly _tag: 'SetHideIncome';
    readonly hideIncome: boolean;
  }

  export function SetHideIncome(p: Omit<SetHideIncome, '_tag'>): SetHideIncome {
    return { _tag: 'SetHideIncome', ...p };
  }

  export interface SetTransfersAsIncomeExpense {
    readonly _tag: 'SetTransfersAsIncomeExpense';
    readonly treatTransfersAsIncomeExpense: boolean;
  }

  export function SetTransfersAsIncomeExpense(
    p: Omit<SetTransfersAsIncomeExpense, '_tag'>,
  ): SetTransfersAsIncomeExpense {
    return { _tag: 'SetTransfersAsIncomeExpense', ...p };
  }

  export interface SetStartDateOfMonth {
    readonly _tag: 'SetStartDateOfMonth';
    readonly startDate: number;
  }

  export function SetStartDateOfMonth(p: Omit<SetStartDateOfMonth, '_tag'>): SetStartDateOfMonth {
    return { _tag: 'SetStartDateOfMonth', ...p };
  }

  export interface DeleteCloudUserData {
    readonly _tag: 'DeleteCloudUserData';
  }

  export const DeleteCloudUserData: DeleteCloudUserData = { _tag: 'DeleteCloudUserData' };

  export interface DeleteAllUserData {
    readonly _tag: 'DeleteAllUserData';
  }

  export const DeleteAllUserData: DeleteAllUserData = { _tag: 'DeleteAllUserData' };

  export interface SwitchLanguage {
    readonly _tag: 'SwitchLanguage';
  }

  export const SwitchLanguage: SwitchLanguage = { _tag: 'SwitchLanguage' };
}
