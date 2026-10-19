/**
 * Google Drive backup (Fresh UI). Logic = Kotlin `DriveBackupScreen` / `DriveBackupViewModel` 1:1: the connection
 * card (disconnected / connected / needs reconnect), auto backup, "back up now", the backups list with restore and the
 * restore confirmation. The consent glue (launching Google's consent UI) lives here, like in Kotlin.
 */
import * as Effect from 'effect/Effect';
import * as Stream from 'effect/Stream';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { RESULT_OK } from '@ivy/drivebackup/data/DriveAuthorizer';
import {
  DriveBackupUiEvent,
  type ConnectionUi,
  type DriveBackupItemUi,
  type DriveBackupUiState,
} from '@ivy/drivebackup/ui/DriveBackupStateEvent';
import { DriveBackupViewModel } from '@ivy/drivebackup/ui/DriveBackupViewModel';
import {
  Button,
  Card,
  Dialog,
  Divider,
  EmptyState,
  FText,
  Icon,
  IconButton,
  Icons,
  ListRow,
  Screen,
  SectionHeader,
  SkeletonRow,
  Spinner,
  Switch,
  TopBar,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { RowGroup, SettingsIcons } from './shared';

type OnEvent = (event: DriveBackupUiEvent) => void;

export const DriveBackupScreen = composable(function DriveBackupScreen(): ReactNode {
  const viewModel = screenScopedViewModel(DriveBackupViewModel);
  const uiState = viewModel.uiState();
  const onEvent: OnEvent = (e) => viewModel.onEvent(e);

  // Kotlin: `LaunchedEffect(viewModel) { consentRequests.collect { consentLauncher.launch(…) } }`.
  // `launch` doesn't suspend the collector in Kotlin, so the promise is not awaited here either.
  LaunchedEffect([viewModel], () =>
    Stream.runForEach(viewModel.consentRequests, (pendingIntent) =>
      Effect.sync(() => {
        pendingIntent.launch().then(
          (r) =>
            viewModel.onEvent(DriveBackupUiEvent.ConsentResult({ granted: r.resultCode === RESULT_OK, data: r.data })),
          () => viewModel.onEvent(DriveBackupUiEvent.ConsentResult({ granted: false, data: null })),
        );
      }),
    ),
  );

  const connected = uiState.connection._tag === 'Connected';

  return (
    <Screen
      scroll
      topBar={
        <TopBar
          title={stringResource(R.string.drive_backup_title)}
          onBack={() => onEvent(DriveBackupUiEvent.BackClick)}
          border
        />
      }
    >
      <ConnectionCard connection={uiState.connection} busy={uiState.busy} onEvent={onEvent} />

      {connected && (
        <>
          <BackupCard uiState={uiState} onEvent={onEvent} />
          <SectionHeader
            title={stringResource(R.string.drive_backup_list_title)}
            trailing={
              uiState.backupsLoading ? (
                <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                  <Spinner size="small" />
                </View>
              ) : (
                <IconButton
                  icon={Icons.Refresh}
                  label={stringResource(R.string.drive_backup_refresh)}
                  onPress={() => onEvent(DriveBackupUiEvent.RefreshClick)}
                />
              )
            }
          />
          <BackupsList uiState={uiState} onEvent={onEvent} />
        </>
      )}

      <Dialog
        visible={uiState.restoreCandidate != null}
        onDismiss={() => onEvent(DriveBackupUiEvent.RestoreDismiss)}
        title={stringResource(R.string.drive_backup_restore_confirm_title)}
        message={
          uiState.restoreCandidate != null
            ? stringResource(R.string.drive_backup_restore_confirm, uiState.restoreCandidate.createdAt)
            : undefined
        }
        confirmLabel={stringResource(R.string.drive_backup_restore)}
        cancelLabel={stringResource(R.string.drive_backup_cancel)}
        onConfirm={() => onEvent(DriveBackupUiEvent.RestoreConfirm)}
      />
    </Screen>
  );
});

// ---------------------------------------------------------------- connection

function ConnectionCard({
  connection,
  busy,
  onEvent,
}: {
  connection: ConnectionUi;
  busy: boolean;
  onEvent: OnEvent;
}): ReactNode {
  const { space } = useFern();
  const connect = (): void => onEvent(DriveBackupUiEvent.ConnectClick);
  const disconnect = (): void => onEvent(DriveBackupUiEvent.DisconnectClick);

  switch (connection._tag) {
    case 'Disconnected':
      return (
        <Card style={{ marginTop: space.l, gap: space.l }}>
          <CardHeader
            icon={SettingsIcons.CloudOff}
            tone="neutral"
            title={stringResource(R.string.drive_backup_intro_title)}
          />
          <FText variant="body" color="textMuted">
            {stringResource(R.string.drive_backup_intro)}
          </FText>
          <Button
            label={stringResource(R.string.drive_backup_connect)}
            icon={Icons.Cloud}
            onPress={connect}
            loading={busy}
            disabled={busy}
            fullWidth
          />
        </Card>
      );
    case 'NeedsReconnect':
      return (
        <Card style={{ marginTop: space.l, gap: space.l }}>
          <CardHeader
            icon={Icons.Warning}
            tone="danger"
            title={connection.email ?? stringResource(R.string.drive_backup_title)}
          />
          <FText variant="body" color="textMuted">
            {stringResource(R.string.drive_backup_needs_reconnect)}
          </FText>
          <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>
            <Button
              label={stringResource(R.string.drive_backup_reconnect)}
              icon={Icons.Refresh}
              onPress={connect}
              loading={busy}
              disabled={busy}
            />
            <Button
              label={stringResource(R.string.drive_backup_disconnect)}
              variant="ghost"
              onPress={disconnect}
              disabled={busy}
            />
          </View>
        </Card>
      );
    case 'Connected':
      return (
        <Card style={{ marginTop: space.l, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <CardHeader
            icon={SettingsIcons.CloudDone}
            tone="primary"
            title={
              connection.email != null
                ? stringResource(R.string.drive_backup_connected_as, connection.email)
                : stringResource(R.string.drive_backup_connected)
            }
            style={{ flex: 1 }}
          />
          <Button
            label={stringResource(R.string.drive_backup_disconnect)}
            variant="ghost"
            size="s"
            onPress={disconnect}
            disabled={busy}
          />
        </Card>
      );
  }
}

function CardHeader({
  icon,
  title,
  tone,
  style,
}: {
  icon: FernIcon;
  title: string;
  tone: 'neutral' | 'primary' | 'danger';
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const bg = tone === 'primary' ? colors.primarySoft : tone === 'danger' ? colors.dangerSoft : colors.surfaceAlt;
  const fg = tone === 'primary' ? 'onPrimarySoft' : tone === 'danger' ? 'danger' : 'text';
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.m }, style]}>
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.m,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={icon} size={22} color={fg} />
      </View>
      <FText variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
        {title}
      </FText>
    </View>
  );
}

// ---------------------------------------------------------------- backup card

function BackupCard({ uiState, onEvent }: { uiState: DriveBackupUiState; onEvent: OnEvent }): ReactNode {
  const { space } = useFern();
  const title = stringResource(R.string.drive_backup_auto_title);
  return (
    <Card padding={0} style={{ marginTop: space.m, overflow: 'hidden' }}>
      <ListRow
        icon={Icons.Recurring}
        title={title}
        subtitle={stringResource(R.string.drive_backup_auto_description, uiState.maxBackups)}
        onPress={() => onEvent(DriveBackupUiEvent.AutoBackupToggle({ enabled: !uiState.autoBackupEnabled }))}
        trailing={
          <Switch
            value={uiState.autoBackupEnabled}
            onChange={(enabled) => onEvent(DriveBackupUiEvent.AutoBackupToggle({ enabled }))}
            label={title}
          />
        }
      />
      <Divider inset={space.l} />
      <View style={{ padding: space.l, gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <Icon icon={Icons.Clock} size={16} color="textMuted" />
          <FText variant="body" color="textMuted" style={{ flex: 1 }}>
            {uiState.lastBackup != null
              ? stringResource(R.string.drive_backup_last_backup, uiState.lastBackup)
              : stringResource(R.string.drive_backup_never)}
          </FText>
        </View>
        {uiState.lastError != null && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
            <Icon icon={Icons.Error} size={16} color="danger" />
            <FText variant="caption" color="danger" style={{ flex: 1 }}>
              {stringResource(R.string.drive_backup_last_error, uiState.lastError)}
            </FText>
          </View>
        )}
        <Button
          label={stringResource(R.string.drive_backup_now)}
          icon={Icons.CloudUpload}
          onPress={() => onEvent(DriveBackupUiEvent.BackupNowClick)}
          loading={uiState.busy}
          disabled={uiState.busy}
          fullWidth
        />
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------- backups list

function BackupsList({ uiState, onEvent }: { uiState: DriveBackupUiState; onEvent: OnEvent }): ReactNode {
  if (uiState.backups.length === 0) {
    if (uiState.backupsLoading) {
      return (
        <Card padding={0}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </Card>
      );
    }
    return <EmptyState icon={Icons.Cloud} title={stringResource(R.string.drive_backup_empty)} />;
  }
  return (
    <RowGroup>
      {uiState.backups.map((backup) => (
        <BackupRow
          key={backup.id}
          backup={backup}
          enabled={!uiState.busy}
          onRestore={() => onEvent(DriveBackupUiEvent.RestoreClick({ backup }))}
        />
      ))}
    </RowGroup>
  );
}

function BackupRow({
  backup,
  enabled,
  onRestore,
}: {
  backup: DriveBackupItemUi;
  enabled: boolean;
  onRestore: () => void;
}): ReactNode {
  return (
    <ListRow
      icon={Icons.File}
      title={backup.createdAt}
      subtitle={backup.size}
      trailing={
        <Button
          label={stringResource(R.string.drive_backup_restore)}
          icon={SettingsIcons.Restore}
          variant="tonal"
          size="s"
          onPress={onRestore}
          disabled={!enabled}
        />
      }
    />
  );
}
