/**
 * Settings (Fresh UI). Logic = Kotlin `SettingsScreen` / `SettingsViewModel` 1:1 (same items, events, navigation
 * targets and confirmations); the layout is the Fern "grouped list" design, not the legacy one.
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Theme } from '@ivy/base/legacy/Theme';
import { composable } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
import { CurrencyPicker } from '@ivy/fern/components';
import {
  Avatar,
  Card,
  Dialog,
  FText,
  Icon,
  Icons,
  ListGroup,
  ListRow,
  ProgressDialog,
  Screen,
  SectionHeader,
  Switch,
  Tappable,
  TopBar,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { Routes } from '@ivy/navigation/Screens';
import { SettingsEvent } from '@ivy/settings/SettingsEvent';
import { SettingsViewModel } from '@ivy/settings/SettingsViewModel';
import { NameSheet, StartDayOfMonthSheet } from './SettingsSheets';
import { t } from '@ivy/core/i18n';

type Overlay = 'none' | 'currency' | 'name' | 'startDay' | 'deleteAll' | 'deleteAllFinal';

/*
 * NOTE: Kotlin declares a "delete cloud data" DeleteModal (→ `SettingsEvent.DeleteCloudUserData`) but nothing ever
 * opens it, and `LogoutLogic.cloudLogout()` only navigates to Main (the app has no cloud account). It's left out here
 * rather than shown as a destructive action that deletes nothing.
 */

/** NOTE(port): Kotlin `BoxWithConstraintsScope.SettingsScreen()` — the scope receiver is dropped. */
export const SettingsScreen = composable(function SettingsScreen(): ReactNode {
  const viewModel = screenScopedViewModel(SettingsViewModel);
  const uiState = viewModel.uiState();
  const root = rootScreen();
  const { space } = useFern();
  const [overlay, setOverlay] = useState<Overlay>('none');
  const close = (): void => setOverlay('none');
  const onEvent = (e: SettingsEvent): void => viewModel.onEvent(e);
  const startDateOfMonth = Number.parseInt(uiState.startDateOfMonth, 10) || 1;

  const switchRow = (
    key: string,
    icon: FernIcon,
    title: string,
    value: boolean,
    onChange: (v: boolean) => void,
    subtitle?: string,
  ): ReactNode => (
    <ListRow
      key={key}
      icon={icon}
      title={title}
      subtitle={subtitle}
      onPress={() => onChange(!value)}
      trailing={<Switch value={value} onChange={onChange} label={title} />}
    />
  );

  return (
    <Screen scroll topBar={<TopBar title={t('settings')} onBack={() => router.back()} border />}>
      {/* ---------------------------------------------------------------- profile */}
      <ProfileCard
        name={uiState.name}
        currencyCode={uiState.currencyCode}
        onEditName={() => setOverlay('name')}
        onEditCurrency={() => setOverlay('currency')}
        style={{ marginTop: space.l }}
      />

      {/* ---------------------------------------------------------------- import & export */}
      <SectionHeader title={t('import_export')} />
      <ListGroup>
        <ListRow
          icon={Icons.Spreadsheet}
          title={t('export_to_csv')}
          subtitle={t('do_not_use_for_backup_purposes')}
          onPress={() => onEvent(SettingsEvent.ExportToCsv({ rootScreen: root }))}
          chevron
        />
        <ListRow
          icon={Icons.ShieldCheck}
          title={t('backup_data')}
          onPress={() => onEvent(SettingsEvent.BackupData({ rootScreen: root }))}
          chevron
        />
        <ListRow
          icon={Icons.Drive}
          title={t('google_drive_backup')}
          onPress={() => router.push(Routes.driveBackup)}
          chevron
        />
        <ListRow
          icon={Icons.Import}
          title={t('import_data')}
          onPress={() => router.push(Routes.import.href({ launchedFromOnboarding: false }))}
          chevron
        />
      </ListGroup>

      {/* ---------------------------------------------------------------- app settings */}
      <SectionHeader title={t('app_settings')} />
      <ListGroup>
        <ListRow
          icon={themeIcon(uiState.currentTheme)}
          title={themeLabel(uiState.currentTheme)}
          subtitle={t('tap_to_switch_theme')}
          onPress={() => onEvent(SettingsEvent.SwitchTheme)}
          trailing={<Icon icon={Icons.Recurring} size={18} color="textSubtle" />}
        />
        {/* NOTE(port): no Language row — the app's only language is English (user decision). */}
        <ListRow
          icon={Icons.Coins}
          title={t('exchange_rates')}
          onPress={() => router.push(Routes.exchangeRates)}
          chevron
        />
        <ListRow
          icon={Icons.CalendarDays}
          title={t('start_date_of_month')}
          value={`${startDateOfMonth}`}
          onPress={() => setOverlay('startDay')}
          chevron
        />
        <ListRow
          icon={Icons.Sparkles}
          title={t('advanced_features')}
          onPress={() => router.push(Routes.features)}
          chevron
        />
      </ListGroup>

      <SectionHeader title="Privacy & display" />
      <ListGroup>
        {switchRow('lock', Icons.Fingerprint, t('lock_app'), uiState.lockApp, (lockApp) =>
          onEvent(SettingsEvent.SetLockApp({ lockApp })),
        )}
        {switchRow(
          'notifications',
          Icons.Bell,
          t('show_notifications'),
          uiState.showNotifications,
          (showNotifications) => onEvent(SettingsEvent.SetShowNotifications({ showNotifications })),
        )}
        {switchRow(
          'hideBalance',
          Icons.Hide,
          t('hide_balance'),
          uiState.hideCurrentBalance,
          (hideCurrentBalance) => onEvent(SettingsEvent.SetHideCurrentBalance({ hideCurrentBalance })),
          t('hide_balance_description'),
        )}
        {switchRow(
          'hideIncome',
          Icons.Hide,
          t('hide_income'),
          uiState.hideIncome,
          (hideIncome) => onEvent(SettingsEvent.SetHideIncome({ hideIncome })),
          t('hide_income_description'),
        )}
        {switchRow(
          'transfers',
          Icons.Transfer,
          t('transfers_as_income_expense'),
          uiState.treatTransfersAsIncomeExpense,
          (treatTransfersAsIncomeExpense) =>
            onEvent(SettingsEvent.SetTransfersAsIncomeExpense({ treatTransfersAsIncomeExpense })),
          t('transfers_as_income_expense_description'),
        )}
      </ListGroup>

      {/* ---------------------------------------------------------------- other */}
      {/* NOTE: rate/share, the Ivy GitHub/Telegram/issue links, T&C/privacy, Releases and Contributors are removed
          (user decision 2026-10-19: no Ivy links in Fern; those screens showed Ivy's GitHub data). */}
      <SectionHeader title={t('other')} />
      <ListGroup>
        <ListRow icon={Icons.Book} title={t('attributions')} onPress={() => router.push(Routes.attributions)} chevron />
      </ListGroup>

      {/* ---------------------------------------------------------------- danger zone */}
      <SectionHeader title={t('danger_zone')} />
      <ListGroup>
        <ListRow
          icon={Icons.Delete}
          title={t('delete_all_user_data')}
          destructive
          onPress={() => setOverlay('deleteAll')}
        />
      </ListGroup>

      {/* ---------------------------------------------------------------- version */}
      <FText
        variant="caption"
        color="textSubtle"
        align="center"
        tabular
        style={{ marginTop: space.xxl, paddingHorizontal: space.l, paddingVertical: space.m }}
      >
        {`${root.buildVersionName} (${root.buildVersionCode})`}
      </FText>

      {/* ---------------------------------------------------------------- overlays */}
      <CurrencyPicker
        visible={overlay === 'currency'}
        onDismiss={close}
        title={t('set_currency')}
        selected={uiState.currencyCode}
        onSelect={(newCurrency) => onEvent(SettingsEvent.SetCurrency({ newCurrency }))}
      />
      <NameSheet
        visible={overlay === 'name'}
        onDismiss={close}
        name={uiState.name}
        onSave={(newName) => onEvent(SettingsEvent.SetName({ newName }))}
      />
      <StartDayOfMonthSheet
        visible={overlay === 'startDay'}
        onDismiss={close}
        selected={startDateOfMonth}
        onSelect={(startDate) => onEvent(SettingsEvent.SetStartDateOfMonth({ startDate }))}
      />
      {/* Kotlin: two-step confirmation for deleting all user data */}
      <Dialog
        visible={overlay === 'deleteAll'}
        onDismiss={close}
        destructive
        title={t('delete_all_user_data_question')}
        message={t('delete_all_user_data_warning', t('your_account'))}
        confirmLabel={t('delete')}
        onConfirm={() => setOverlay('deleteAllFinal')}
      />
      <Dialog
        visible={overlay === 'deleteAllFinal'}
        onDismiss={close}
        destructive
        title={t('confirm_all_userd_data_deletion', t('all_of_your_data'))}
        message={t('final_deletion_warning')}
        confirmLabel={t('delete')}
        onConfirm={() => {
          close();
          onEvent(SettingsEvent.DeleteAllUserData);
        }}
      />
      <ProgressDialog
        visible={uiState.progressState}
        title={t('exporting_data')}
        message={t('exporting_data_description')}
      />
    </Screen>
  );
});

// ---------------------------------------------------------------- profile card

function ProfileCard({
  name,
  currencyCode,
  onEditName,
  onEditCurrency,
  style,
}: {
  name: string;
  currencyCode: string;
  onEditName: () => void;
  onEditCurrency: () => void;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, space } = useFern();
  const displayName = name.trim() !== '' ? name : t('anonymous');
  return (
    <Card padding={0} style={[{ overflow: 'hidden' }, style]}>
      <Tappable
        onPress={onEditName}
        scale={false}
        accessibilityLabel={`${t('edit_name')}: ${displayName}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.l, padding: space.l }}
      >
        <Avatar name={name} icon={Icons.User} size={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="overline" color="textMuted">
            {t('account_uppercase')}
          </FText>
          <FText variant="h3" numberOfLines={1}>
            {displayName}
          </FText>
        </View>
        <Icon icon={Icons.Edit} size={18} color="textSubtle" />
      </Tappable>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <ListRow icon={Icons.Banknote} title={t('set_currency')} value={currencyCode} onPress={onEditCurrency} chevron />
    </Card>
  );
}

// ---------------------------------------------------------------- helpers

function themeLabel(theme: Theme): string {
  switch (theme) {
    case Theme.LIGHT:
      return t('light_mode');
    case Theme.DARK:
      return t('dark_mode');
    case Theme.AMOLED_DARK:
      return t('amoled_mode');
    case Theme.AUTO:
      return t('auto_mode');
  }
}

function themeIcon(theme: Theme): FernIcon {
  switch (theme) {
    case Theme.LIGHT:
      return Icons.Sun;
    case Theme.DARK:
      return Icons.Moon;
    case Theme.AMOLED_DARK:
      return Icons.ThemeAmoled;
    case Theme.AUTO:
      return Icons.ThemeAuto;
  }
}
