/**
 * Settings: profile (name, currency), import & export, app settings, privacy switches, attributions, delete all data,
 * version. Same items, navigation targets and confirmations as the Kotlin `SettingsScreen`; Fern "grouped list" layout.
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { t } from '@fern/core/i18n';
import { CurrencyPicker } from '@fern/fern/components';
import {
  Avatar,
  Dialog,
  FText,
  Icon,
  Icons,
  ListGroup,
  ListRow,
  ProgressDialog,
  Screen,
  SectionHeader,
  SwitchRow,
  Tappable,
  TopBar,
  useFern,
  type FernIcon,
} from '@fern/fern/ui';
import { Routes } from '@fern/navigation/Screens';
import { Theme } from '../data/settings';
import { useSettingsScreen } from '../hooks/useSettingsScreen';
import { NameSheet, StartDayOfMonthSheet, TimeZoneSheet } from './SettingsSheets';

type Overlay = 'none' | 'currency' | 'name' | 'startDay' | 'timeZone' | 'deleteAll' | 'deleteAllFinal';

/*
 * NOTE: Kotlin declares a "delete cloud data" DeleteModal (→ `SettingsEvent.DeleteCloudUserData`) but nothing ever
 * opens it, and `LogoutLogic.cloudLogout()` only navigates to Main (the app has no cloud account). It's left out here
 * rather than shown as a destructive action that deletes nothing.
 */

export function SettingsScreen(): ReactNode {
  const s = useSettingsScreen();
  const { space } = useFern();
  const [overlay, setOverlay] = useState<Overlay>('none');
  const close = (): void => setOverlay('none');

  const switchRow = (
    key: string,
    icon: FernIcon,
    title: string,
    value: boolean,
    onChange: (v: boolean) => void,
    subtitle?: string,
  ): ReactNode => (
    <SwitchRow key={key} icon={icon} title={title} subtitle={subtitle} value={value} onChange={onChange} />
  );

  return (
    <Screen scroll topBar={<TopBar title={t('settings')} onBack={() => router.back()} border />}>
      {/* ---------------------------------------------------------------- profile */}
      <ProfileCard
        name={s.name}
        currencyCode={s.currencyCode}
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
          onPress={s.exportToCsv}
          chevron
        />
        <ListRow icon={Icons.ShieldCheck} title={t('backup_data')} onPress={s.backupData} chevron />
        <ListRow
          icon={Icons.Drive}
          title={t('google_drive_backup')}
          onPress={() => router.push(Routes.driveBackup.href({ launchedFromOnboarding: false }))}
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
          icon={themeIcon(s.currentTheme)}
          title={themeLabel(s.currentTheme)}
          subtitle={t('tap_to_switch_theme')}
          onPress={s.switchTheme}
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
          value={`${s.startDateOfMonth}`}
          onPress={() => setOverlay('startDay')}
          chevron
        />
        <ListRow
          icon={Icons.TimeZone}
          title={t('time_zone')}
          subtitle={s.timeZone?.label}
          onPress={() => setOverlay('timeZone')}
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
        {switchRow('lock', Icons.Fingerprint, t('lock_app'), s.toggles.lockApp, (v) => s.setToggle('lockApp', v))}
        {switchRow('notifications', Icons.Bell, t('show_notifications'), s.toggles.showNotifications, (v) =>
          s.setToggle('showNotifications', v),
        )}
        {switchRow(
          'hideBalance',
          Icons.Hide,
          t('hide_balance'),
          s.toggles.hideCurrentBalance,
          (v) => s.setToggle('hideCurrentBalance', v),
          t('hide_balance_description'),
        )}
        {switchRow(
          'hideIncome',
          Icons.Hide,
          t('hide_income'),
          s.toggles.hideIncome,
          (v) => s.setToggle('hideIncome', v),
          t('hide_income_description'),
        )}
        {switchRow(
          'transfers',
          Icons.Transfer,
          t('transfers_as_income_expense'),
          s.toggles.treatTransfersAsIncomeExpense,
          (v) => s.setToggle('treatTransfersAsIncomeExpense', v),
          t('transfers_as_income_expense_description'),
        )}
      </ListGroup>

      {/* ---------------------------------------------------------------- other */}
      {/* NOTE: rate/share, the original app's GitHub/Telegram/issue links, T&C/privacy, Releases and Contributors are removed
          (user decision 2026-10-19: no links to the original app in Fern; those screens showed its GitHub data). */}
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
        {s.versionLabel}
      </FText>

      {/* ---------------------------------------------------------------- overlays */}
      <CurrencyPicker
        visible={overlay === 'currency'}
        onDismiss={close}
        title={t('set_currency')}
        selected={s.currencyCode}
        onSelect={s.setCurrency}
      />
      <NameSheet visible={overlay === 'name'} onDismiss={close} name={s.name} onSave={s.setName} />
      <StartDayOfMonthSheet
        visible={overlay === 'startDay'}
        onDismiss={close}
        selected={s.startDateOfMonth}
        onSelect={s.setStartDayOfMonth}
      />
      {s.timeZone != null && (
        <TimeZoneSheet
          visible={overlay === 'timeZone'}
          onDismiss={close}
          choice={s.timeZone}
          onSelect={s.setTimeZone}
        />
      )}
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
          s.deleteAllUserData();
        }}
      />
      <ProgressDialog visible={s.exporting} title={t('exporting_data')} message={t('exporting_data_description')} />
    </Screen>
  );
}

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
  const { space } = useFern();
  const displayName = name.trim() !== '' ? name : t('anonymous');
  return (
    <ListGroup style={style}>
      <Tappable
        onPress={onEditName}
        scale={false}
        accessibilityLabel={`${t('edit_name')}: ${displayName}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.l, padding: space.l }}
      >
        <Avatar name={name} icon={Icons.User} size={56} />
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="overline" color="textMuted">
            {t('account_uppercase')}
          </FText>
          <FText variant="h3" numberOfLines={1}>
            {displayName}
          </FText>
        </View>
        <Icon icon={Icons.Edit} size={18} color="textSubtle" />
      </Tappable>
      <ListRow icon={Icons.Banknote} title={t('set_currency')} value={currencyCode} onPress={onEditCurrency} chevron />
    </ListGroup>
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
