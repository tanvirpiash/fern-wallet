/**
 * Settings (Fresh UI). Logic = Kotlin `SettingsScreen` / `SettingsViewModel` 1:1 (same items, events, navigation
 * targets and confirmations); the layout is the Fern "grouped list" design, not the legacy one.
 */
import { useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Theme } from '@ivy/base/legacy/Theme';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { CurrencyPicker } from '@ivy/fern/components';
import {
  Card,
  Dialog,
  FText,
  Icon,
  Icons,
  ListRow,
  Screen,
  SectionHeader,
  Switch,
  Tappable,
  TopBar,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { Locale } from '@ivy/java/util';
import { Constants } from '@ivy/legacy/Constants';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import {
  AttributionsScreen,
  ContributorsScreen,
  DriveBackupScreen,
  ExchangeRatesScreen,
  FeaturesScreen,
  ImportScreen,
  ReleasesScreen,
} from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { SettingsEvent } from '@ivy/settings/SettingsEvent';
import { SettingsViewModel } from '@ivy/settings/SettingsViewModel';
import { NameSheet, StartDayOfMonthSheet } from './SettingsSheets';
import { BlockingProgress, RowGroup, SettingsIcons } from './shared';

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
  const nav = navigation();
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

  const linkRow = (key: string, icon: FernIcon, title: string, url: string): ReactNode => (
    <ListRow
      key={key}
      icon={icon}
      title={title}
      onPress={() => root.openUrlInBrowser(url)}
      trailing={<Icon icon={Icons.ExternalLink} size={16} color="textSubtle" />}
    />
  );

  return (
    <Screen scroll topBar={<TopBar title={stringResource(R.string.settings)} onBack={() => nav.back()} border />}>
      {/* ---------------------------------------------------------------- profile */}
      <ProfileCard
        name={uiState.name}
        currencyCode={uiState.currencyCode}
        onEditName={() => setOverlay('name')}
        onEditCurrency={() => setOverlay('currency')}
        style={{ marginTop: space.l }}
      />

      {/* ---------------------------------------------------------------- import & export */}
      <SectionHeader title={stringResource(R.string.import_export)} />
      <RowGroup>
        <ListRow
          icon={SettingsIcons.Csv}
          title={stringResource(R.string.export_to_csv)}
          subtitle={stringResource(R.string.do_not_use_for_backup_purposes)}
          onPress={() => onEvent(SettingsEvent.ExportToCsv({ rootScreen: root }))}
          chevron
        />
        <ListRow
          icon={SettingsIcons.Shield}
          title={stringResource(R.string.backup_data)}
          onPress={() => onEvent(SettingsEvent.BackupData({ rootScreen: root }))}
          chevron
        />
        <ListRow
          icon={SettingsIcons.Drive}
          title={stringResource(R.string.google_drive_backup)}
          onPress={() => nav.navigateTo(DriveBackupScreen)}
          chevron
        />
        <ListRow
          icon={Icons.Import}
          title={stringResource(R.string.import_data)}
          onPress={() => nav.navigateTo(ImportScreen({ launchedFromOnboarding: false }))}
          chevron
        />
      </RowGroup>

      {/* ---------------------------------------------------------------- app settings */}
      <SectionHeader title={stringResource(R.string.app_settings)} />
      <RowGroup>
        <ListRow
          icon={themeIcon(uiState.currentTheme)}
          title={themeLabel(uiState.currentTheme)}
          subtitle={stringResource(R.string.tap_to_switch_theme)}
          onPress={() => onEvent(SettingsEvent.SwitchTheme)}
          trailing={<Icon icon={Icons.Recurring} size={18} color="textSubtle" />}
        />
        {uiState.languageOptionVisible && (
          <ListRow
            icon={Icons.Language}
            title={stringResource(R.string.language)}
            value={localeDisplayName()}
            onPress={() => onEvent(SettingsEvent.SwitchLanguage)}
            chevron
          />
        )}
        <ListRow
          icon={Icons.Coins}
          title={stringResource(R.string.exchange_rates)}
          onPress={() => nav.navigateTo(ExchangeRatesScreen)}
          chevron
        />
        <ListRow
          icon={SettingsIcons.StartDay}
          title={stringResource(R.string.start_date_of_month)}
          value={`${startDateOfMonth}`}
          onPress={() => setOverlay('startDay')}
          chevron
        />
        <ListRow
          icon={Icons.Sparkles}
          title={stringResource(R.string.advanced_features)}
          onPress={() => nav.navigateTo(FeaturesScreen)}
          chevron
        />
      </RowGroup>

      <SectionHeader title="Privacy & display" />
      <RowGroup>
        {switchRow('lock', Icons.Fingerprint, stringResource(R.string.lock_app), uiState.lockApp, (lockApp) =>
          onEvent(SettingsEvent.SetLockApp({ lockApp })),
        )}
        {switchRow(
          'notifications',
          Icons.Bell,
          stringResource(R.string.show_notifications),
          uiState.showNotifications,
          (showNotifications) => onEvent(SettingsEvent.SetShowNotifications({ showNotifications })),
        )}
        {switchRow(
          'hideBalance',
          Icons.Hide,
          stringResource(R.string.hide_balance),
          uiState.hideCurrentBalance,
          (hideCurrentBalance) => onEvent(SettingsEvent.SetHideCurrentBalance({ hideCurrentBalance })),
          stringResource(R.string.hide_balance_description),
        )}
        {switchRow(
          'hideIncome',
          Icons.Hide,
          stringResource(R.string.hide_income),
          uiState.hideIncome,
          (hideIncome) => onEvent(SettingsEvent.SetHideIncome({ hideIncome })),
          stringResource(R.string.hide_income_description),
        )}
        {switchRow(
          'transfers',
          Icons.Transfer,
          stringResource(R.string.transfers_as_income_expense),
          uiState.treatTransfersAsIncomeExpense,
          (treatTransfersAsIncomeExpense) =>
            onEvent(SettingsEvent.SetTransfersAsIncomeExpense({ treatTransfersAsIncomeExpense })),
          stringResource(R.string.transfers_as_income_expense_description),
        )}
      </RowGroup>

      {/* ---------------------------------------------------------------- other */}
      <SectionHeader title={stringResource(R.string.other)} />
      <RowGroup>
        <ListRow
          icon={Icons.Star}
          title={stringResource(R.string.rate_us_on_google_play)}
          onPress={() => root.reviewIvyWallet(/* dismissReviewCard = */ false)}
          chevron
        />
        <ListRow
          icon={Icons.Share}
          title={stringResource(R.string.share_ivy_wallet)}
          onPress={() => root.shareIvyWallet()}
          chevron
        />
        {linkRow('repo', Icons.Code, stringResource(R.string.ivy_wallet_is_opensource), Constants.URL_IVY_WALLET_REPO)}
      </RowGroup>

      {/* ---------------------------------------------------------------- product */}
      <SectionHeader title={stringResource(R.string.product)} />
      <RowGroup>
        {linkRow(
          'telegram',
          SettingsIcons.Telegram,
          stringResource(R.string.ivy_telegram),
          Constants.URL_IVY_TELEGRAM_INVITE,
        )}
        {linkRow('help', SettingsIcons.HelpCenter, stringResource(R.string.help_center), Constants.URL_HELP_CENTER)}
        <ListRow
          icon={SettingsIcons.Releases}
          title={stringResource(R.string.releases)}
          onPress={() => nav.navigateTo(ReleasesScreen)}
          chevron
        />
        {linkRow('bug', SettingsIcons.Bug, stringResource(R.string.report_bug), Constants.URL_GITHUB_NEW_ISSUE)}
        {linkRow(
          'feature',
          SettingsIcons.Idea,
          stringResource(R.string.request_a_feature),
          Constants.URL_GITHUB_NEW_ISSUE,
        )}
        {linkRow(
          'support',
          SettingsIcons.Support,
          stringResource(R.string.contact_support),
          Constants.URL_IVY_TELEGRAM_INVITE,
        )}
        <ListRow
          icon={SettingsIcons.Contributors}
          title={stringResource(R.string.project_contributors)}
          onPress={() => nav.navigateTo(ContributorsScreen)}
          chevron
        />
        <ListRow
          icon={SettingsIcons.Attributions}
          title={stringResource(R.string.attributions)}
          onPress={() => nav.navigateTo(AttributionsScreen)}
          chevron
        />
        {linkRow('terms', SettingsIcons.Terms, stringResource(R.string.terms_conditions), Constants.URL_TC)}
        {linkRow(
          'privacy',
          SettingsIcons.Shield,
          stringResource(R.string.privacy_policy),
          Constants.URL_PRIVACY_POLICY,
        )}
      </RowGroup>

      {/* ---------------------------------------------------------------- danger zone */}
      <SectionHeader title={stringResource(R.string.danger_zone)} />
      <RowGroup>
        <ListRow
          icon={Icons.Delete}
          title={stringResource(R.string.delete_all_user_data)}
          destructive
          onPress={() => setOverlay('deleteAll')}
        />
      </RowGroup>

      {/* ---------------------------------------------------------------- version */}
      <Tappable
        onPress={() => nav.navigateTo(ReleasesScreen)}
        scale={false}
        accessibilityLabel={`Version ${root.buildVersionName} (${root.buildVersionCode})`}
        style={{ alignSelf: 'center', marginTop: space.xxl, paddingHorizontal: space.l, paddingVertical: space.m }}
      >
        <FText variant="caption" color="textSubtle" align="center" tabular>
          {`${root.buildVersionName} (${root.buildVersionCode})`}
        </FText>
      </Tappable>

      {/* ---------------------------------------------------------------- overlays */}
      <CurrencyPicker
        visible={overlay === 'currency'}
        onDismiss={close}
        title={stringResource(R.string.set_currency)}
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
        title={stringResource(R.string.delete_all_user_data_question)}
        message={stringResource(R.string.delete_all_user_data_warning, stringResource(R.string.your_account))}
        confirmLabel={stringResource(R.string.delete)}
        onConfirm={() => setOverlay('deleteAllFinal')}
      />
      <Dialog
        visible={overlay === 'deleteAllFinal'}
        onDismiss={close}
        destructive
        title={stringResource(R.string.confirm_all_userd_data_deletion, stringResource(R.string.all_of_your_data))}
        message={stringResource(R.string.final_deletion_warning)}
        confirmLabel={stringResource(R.string.delete)}
        onConfirm={() => {
          close();
          onEvent(SettingsEvent.DeleteAllUserData);
        }}
      />
      <BlockingProgress
        visible={uiState.progressState}
        title={stringResource(R.string.exporting_data)}
        message={stringResource(R.string.exporting_data_description)}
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
  const displayName = name.trim() !== '' ? name : stringResource(R.string.anonymous);
  const initial = name.trim() !== '' ? name.trim().charAt(0).toUpperCase() : null;
  return (
    <Card padding={0} style={[{ overflow: 'hidden' }, style]}>
      <Tappable
        onPress={onEditName}
        scale={false}
        accessibilityLabel={`${stringResource(R.string.edit_name)}: ${displayName}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.l, padding: space.l }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {initial != null ? (
            <FText variant="h2" color="onPrimarySoft">
              {initial}
            </FText>
          ) : (
            <Icon icon={SettingsIcons.User} size={26} color="onPrimarySoft" />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="overline" color="textMuted">
            {stringResource(R.string.account_uppercase)}
          </FText>
          <FText variant="h3" numberOfLines={1}>
            {displayName}
          </FText>
        </View>
        <Icon icon={Icons.Edit} size={18} color="textSubtle" />
      </Tappable>
      <View style={{ height: 1, backgroundColor: colors.border }} />
      <ListRow
        icon={Icons.Banknote}
        title={stringResource(R.string.set_currency)}
        value={currencyCode}
        onPress={onEditCurrency}
        chevron
      />
    </Card>
  );
}

// ---------------------------------------------------------------- helpers

function themeLabel(theme: Theme): string {
  switch (theme) {
    case Theme.LIGHT:
      return stringResource(R.string.light_mode);
    case Theme.DARK:
      return stringResource(R.string.dark_mode);
    case Theme.AMOLED_DARK:
      return stringResource(R.string.amoled_mode);
    case Theme.AUTO:
      return stringResource(R.string.auto_mode);
  }
}

function themeIcon(theme: Theme): FernIcon {
  switch (theme) {
    case Theme.LIGHT:
      return Icons.Sun;
    case Theme.DARK:
      return Icons.Moon;
    case Theme.AMOLED_DARK:
      return SettingsIcons.ThemeAmoled;
    case Theme.AUTO:
      return SettingsIcons.ThemeAuto;
  }
}

/** Kotlin `Locale.getDefault().displayName` (the shim has no display names, so ask Intl, falling back to the tag). */
function localeDisplayName(): string {
  const tag = Locale.getDefault().toLanguageTag();
  try {
    const names = new Intl.DisplayNames([tag], { type: 'language' });
    return names.of(tag) ?? tag;
  } catch {
    return tag;
  }
}
