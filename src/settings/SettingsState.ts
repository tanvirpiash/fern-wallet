import type { Theme } from '@ivy/base/legacy/Theme';

export interface SettingsState {
  readonly currencyCode: string;
  readonly name: string;
  readonly currentTheme: Theme;
  readonly lockApp: boolean;
  readonly showNotifications: boolean;
  readonly hideCurrentBalance: boolean;
  readonly hideIncome: boolean;
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly startDateOfMonth: string;
  readonly progressState: boolean;
  readonly languageOptionVisible: boolean;
}

export function SettingsState(p: SettingsState): SettingsState {
  return p;
}
