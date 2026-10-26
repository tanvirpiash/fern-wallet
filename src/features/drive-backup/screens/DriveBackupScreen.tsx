/**
 * Google Drive backup (Fresh UI): the connection card (disconnected / connected / needs reconnect), auto backup,
 * "back up now", the backups list with restore and the restore confirmation. State: `useDriveBackupScreen`.
 * From onboarding ("Restore from Google Drive") only connect + restore: no auto backup or "back up now" (an empty
 * wallet's backup would push a real one out of the kept backups).
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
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
  IconTile,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  SkeletonList,
  Spinner,
  SwitchRow,
  TopBar,
  useFern,
  type FernIcon,
} from '@fern/fern/ui';
import { t } from '@fern/core/i18n';
import { useDriveBackupScreen, type ConnectionUi, type DriveBackupItemUi } from '../hooks/useDriveBackupScreen';

type ScreenState = ReturnType<typeof useDriveBackupScreen>;

export function DriveBackupScreen({ launchedFromOnboarding = false }: { launchedFromOnboarding?: boolean }): ReactNode {
  const screen = useDriveBackupScreen(launchedFromOnboarding);
  const connected = screen.connection.kind === 'connected';
  const title = launchedFromOnboarding ? t('drive_restore_title') : t('drive_backup_title');

  return (
    <Screen scroll topBar={<TopBar title={title} onBack={screen.back} border />}>
      <ConnectionCard
        connection={screen.connection}
        restoreOnly={launchedFromOnboarding}
        busy={screen.busy}
        onConnect={screen.connect}
        onDisconnect={screen.disconnect}
      />

      {connected && (
        <>
          {!launchedFromOnboarding && <BackupCard screen={screen} />}
          <SectionHeader
            title={t('drive_backup_list_title')}
            trailing={
              screen.backupsLoading ? (
                <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                  <Spinner size="small" />
                </View>
              ) : (
                <IconButton icon={Icons.Refresh} label={t('drive_backup_refresh')} onPress={screen.refresh} />
              )
            }
          />
          <BackupsList screen={screen} />
        </>
      )}

      <Dialog
        visible={screen.restoreCandidate != null}
        onDismiss={screen.dismissRestore}
        title={t('drive_backup_restore_confirm_title')}
        message={
          screen.restoreCandidate != null
            ? t('drive_backup_restore_confirm', screen.restoreCandidate.createdAt)
            : undefined
        }
        confirmLabel={t('drive_backup_restore')}
        cancelLabel={t('drive_backup_cancel')}
        onConfirm={screen.confirmRestore}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- connection

function ConnectionCard({
  connection,
  restoreOnly,
  busy,
  onConnect: connect,
  onDisconnect: disconnect,
}: {
  connection: ConnectionUi;
  /** onboarding: the intro is about restoring */
  restoreOnly: boolean;
  busy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}): ReactNode {
  const { space } = useFern();

  switch (connection.kind) {
    case 'disconnected':
      return (
        <Card style={{ marginTop: space.l, gap: space.l }}>
          <CardHeader
            icon={Icons.CloudOff}
            tone="neutral"
            title={restoreOnly ? t('drive_restore_intro_title') : t('drive_backup_intro_title')}
          />
          <FText variant="body" color="textMuted">
            {restoreOnly ? t('drive_restore_intro') : t('drive_backup_intro')}
          </FText>
          <Button
            label={t('drive_backup_connect')}
            icon={Icons.Cloud}
            onPress={connect}
            loading={busy}
            disabled={busy}
            fullWidth
          />
        </Card>
      );
    case 'needsReconnect':
      return (
        <Card style={{ marginTop: space.l, gap: space.l }}>
          <CardHeader icon={Icons.Warning} tone="danger" title={connection.email ?? t('drive_backup_title')} />
          <FText variant="body" color="textMuted">
            {t('drive_backup_needs_reconnect')}
          </FText>
          <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>
            <Button
              label={t('drive_backup_reconnect')}
              icon={Icons.Refresh}
              onPress={connect}
              loading={busy}
              disabled={busy}
            />
            <Button label={t('drive_backup_disconnect')} variant="ghost" onPress={disconnect} disabled={busy} />
          </View>
        </Card>
      );
    case 'connected':
      return (
        <Card style={{ marginTop: space.l, flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          <CardHeader
            icon={Icons.CloudDone}
            tone="primary"
            title={
              connection.email != null ? t('drive_backup_connected_as', connection.email) : t('drive_backup_connected')
            }
            style={{ flex: 1 }}
          />
          <Button label={t('drive_backup_disconnect')} variant="ghost" size="s" onPress={disconnect} disabled={busy} />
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
  const { space } = useFern();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.m }, style]}>
      <IconTile icon={icon} tone={tone} />
      <FText variant="bodyStrong" style={{ flex: 1 }} numberOfLines={2}>
        {title}
      </FText>
    </View>
  );
}

// ---------------------------------------------------------------- backup card

function BackupCard({ screen }: { screen: ScreenState }): ReactNode {
  const { space } = useFern();
  const title = t('drive_backup_auto_title');
  return (
    <Card padding={0} style={{ marginTop: space.m }}>
      <SwitchRow
        icon={Icons.Recurring}
        title={title}
        subtitle={t('drive_backup_auto_description', screen.maxBackups)}
        value={screen.autoBackupEnabled}
        onChange={screen.setAutoBackup}
      />
      <Divider inset={space.l} />
      <View style={{ padding: space.l, gap: space.m }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <Icon icon={Icons.Clock} size={16} color="textMuted" />
          <FText variant="body" color="textMuted" style={{ flex: 1 }}>
            {screen.lastBackup != null ? t('drive_backup_last_backup', screen.lastBackup) : t('drive_backup_never')}
          </FText>
        </View>
        {screen.lastError != null && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
            <Icon icon={Icons.Error} size={16} color="danger" />
            <FText variant="caption" color="danger" style={{ flex: 1 }}>
              {t('drive_backup_last_error', screen.lastError)}
            </FText>
          </View>
        )}
        <Button
          label={t('drive_backup_now')}
          icon={Icons.CloudUpload}
          onPress={screen.backupNow}
          loading={screen.busy}
          disabled={screen.busy}
          fullWidth
        />
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------- backups list

function BackupsList({ screen }: { screen: ScreenState }): ReactNode {
  if (screen.backups.length === 0) {
    if (screen.backupsLoading) {
      return <SkeletonList count={3} grouped trailing="none" />;
    }
    return <EmptyState icon={Icons.Cloud} title={t('drive_backup_empty')} />;
  }
  return (
    <ListGroup>
      {screen.backups.map((backup) => (
        <BackupRow key={backup.id} backup={backup} enabled={!screen.busy} onRestore={() => screen.askRestore(backup)} />
      ))}
    </ListGroup>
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
          label={t('drive_backup_restore')}
          icon={Icons.Restore}
          variant="tonal"
          size="s"
          onPress={onRestore}
          disabled={!enabled}
        />
      }
    />
  );
}
