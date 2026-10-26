/**
 * Google Drive backup screen state (Kotlin `DriveBackupViewModel`): the connection (from the stored Drive settings),
 * auto backup, the last backup / error, the backups in Drive (loaded whenever the connection becomes usable) and the
 * restore confirmation. Long-running actions (connect, disconnect, back up, restore) run one at a time (`busy`).
 * Launched from onboarding ("Restore from Google Drive"): a successful restore hands back to onboarding like a backup
 * file import (`importFinished`) and closes the screen.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { t } from '@fern/core/i18n';
import { isAlreadyUpToDate, type ImportResult } from '@fern/features/backup/logic/importResult';
import { importFinished } from '@fern/features/onboarding/logic/onboardingFlow';
import { showToast } from '@fern/core/toast';
import { DateTimeFormatter, FormatStyle } from '@fern/core/time/dateTimeFormatter';
import { formatFixed } from '@fern/core/money/format';
import { Instant } from '@js-joda/core';
import { zone } from '@fern/core/time/clock';
import { readDriveBackupSettings } from '../data/driveBackupPrefs';
import { authorizationFromConsent, authorize, requestConsent, signOut } from '../data/googleAuth';
import {
  backup,
  disconnect,
  errorMessage,
  listBackups,
  MAX_BACKUPS,
  onAuthorized,
  restore,
  setAutoBackupEnabled,
  type DriveBackup,
  type DriveBackupError,
} from '../logic/driveBackup';
import { DriveBackupKeys } from '../data/driveBackupPrefs';

/** The settings this screen's query reads (`test/settingKeys.test.ts` checks the list). */
export const DRIVE_BACKUP_SETTINGS: readonly string[] = Object.values(DriveBackupKeys);

export type ConnectionUi =
  | { readonly kind: 'disconnected' }
  | { readonly kind: 'connected'; readonly email: string | null }
  | { readonly kind: 'needsReconnect'; readonly email: string | null };

export interface DriveBackupItemUi {
  readonly id: string;
  readonly createdAt: string;
  readonly size: string | null;
}

const BYTES_IN_KB = 1024.0;
const dateFormatter = DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT);

function formatDate(instant: Instant): string {
  return dateFormatter.format(instant.atZone(zone()));
}

function formatSize(bytes: number): string {
  const kb = bytes / BYTES_IN_KB;
  return kb < BYTES_IN_KB ? `${formatFixed(kb, 1)} KB` : `${formatFixed(kb / BYTES_IN_KB, 1)} MB`;
}

function toUi(backup: DriveBackup): DriveBackupItemUi {
  return {
    id: backup.id,
    createdAt: backup.createdAt != null ? formatDate(backup.createdAt) : backup.name,
    size: backup.sizeBytes != null ? formatSize(backup.sizeBytes) : null,
  };
}

function showError(message: string): void {
  showToast(t('drive_backup_error', message));
}

/** `block()`, then `after()` however it ends (outside the hook: React Compiler can't compile `finally` yet). */
async function runThen<T>(block: () => Promise<T>, after: () => void): Promise<T> {
  try {
    return await block();
  } finally {
    after();
  }
}

function handleError(error: DriveBackupError): void {
  // consentRequired: the screen switches to the "Reconnect" state via the stored settings
  if (error.kind === 'failure') showError(error.message);
}

/**
 * A backup with data (or whose data the wallet already has): onboarding goes on (to the currency step, which
 * completes it for a restored wallet) and the screen closes. An empty one keeps the screen open, so another backup
 * can be picked.
 */
export function restoredFromOnboarding(r: ImportResult): void {
  if (r.transactionsImported + r.accountsImported + r.categoriesImported === 0 && !isAlreadyUpToDate(r)) return;
  importFinished(true);
  if (router.canGoBack()) router.back();
}

export function useDriveBackupScreen(launchedFromOnboarding = false) {
  const settings = useScreenQuery({
    queryKey: ['driveBackupSettings'],
    meta: { settings: DRIVE_BACKUP_SETTINGS },
    queryFn: readDriveBackupSettings,
  }).data;
  const [backups, setBackups] = useState<readonly DriveBackupItemUi[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [restoreCandidate, setRestoreCandidate] = useState<DriveBackupItemUi | null>(null);

  let connection: ConnectionUi;
  if (settings == null || !settings.connected) connection = { kind: 'disconnected' };
  else if (settings.needsReconnect) connection = { kind: 'needsReconnect', email: settings.accountEmail };
  else connection = { kind: 'connected', email: settings.accountEmail };

  const loadBackups = async (): Promise<void> => {
    setBackupsLoading(true);
    const result = await listBackups();
    if (!result.ok) handleError(result.error);
    else setBackups(result.value.map(toUi));
    setBackupsLoading(false);
  };

  // Load once whenever the connection becomes usable (open, connect, reconnect)
  const usable = settings != null && settings.connected && !settings.needsReconnect;
  const wasUsable = useRef(false);
  const onUsableChanged = useEffectEvent((isUsable: boolean) => {
    if (isUsable && !wasUsable.current) void loadBackups();
    wasUsable.current = isUsable;
  });
  useEffect(() => onUsableChanged(usable), [usable]);

  /** Runs [block] unless another action is running; resolves `undefined` when skipped. */
  const launchBusy = async <T>(block: () => Promise<T>): Promise<T | undefined> => {
    if (busyRef.current) return undefined;
    busyRef.current = true;
    setBusy(true);
    return runThen(block, () => {
      busyRef.current = false;
      setBusy(false);
    });
  };

  /** Saves the connection for a granted token (backups then load via the settings). */
  const completeAuthorization = async (token: string): Promise<void> => {
    const result = await onAuthorized(token);
    if (!result.ok) handleError(result.error);
  };

  /**
   * Google's consent UI (not busy while it's open), then the token it granted. Asked once per tap: an account that
   * signed in without allowing Drive access is signed out, so the next Connect starts again at the account chooser
   * (asking again at once reopened the UI until the user cancelled, or looped without UI).
   */
  const askConsent = async (): Promise<void> => {
    const consent = await requestConsent();
    if (!consent.granted) {
      showToast(t('drive_backup_connect_cancelled'));
      return;
    }
    await launchBusy(async () => {
      try {
        const token = await authorizationFromConsent(consent.response);
        if (token == null) {
          await signOut();
          showToast(t('drive_backup_connect_cancelled'));
          return;
        }
        await completeAuthorization(token);
      } catch (e) {
        console.error('[drive] Google Drive consent failed', e);
        showToast(t('drive_backup_connect_cancelled'));
      }
    });
  };

  const connect = async (): Promise<void> => {
    const needsConsent = await launchBusy(async () => {
      try {
        const token = await authorize();
        if (token == null) return true;
        await completeAuthorization(token);
      } catch (e) {
        console.error('[drive] Google Drive authorization failed', e);
        showError(errorMessage(e));
      }
      return false;
    });
    if (needsConsent === true) await askConsent();
  };

  return {
    launchedFromOnboarding,
    connection,
    autoBackupEnabled: settings?.autoBackupEnabled ?? false,
    maxBackups: MAX_BACKUPS,
    lastBackup: settings?.lastBackupAt != null ? formatDate(Instant.ofEpochMilli(settings.lastBackupAt)) : null,
    lastError: settings?.lastError ?? null,
    backups,
    backupsLoading,
    busy,
    restoreCandidate,

    back: () => router.back(),
    connect: () => void connect(),
    disconnect: () =>
      void launchBusy(async () => {
        await disconnect();
        setBackups([]);
      }),
    backupNow: () =>
      void launchBusy(async () => {
        const result = await backup();
        if (!result.ok) handleError(result.error);
        else {
          showToast(t('drive_backup_success'));
          await loadBackups();
        }
      }),
    setAutoBackup: (enabled: boolean) => setAutoBackupEnabled(enabled),
    refresh: () => void loadBackups(),
    askRestore: (item: DriveBackupItemUi) => setRestoreCandidate(item),
    dismissRestore: () => setRestoreCandidate(null),
    confirmRestore: () => {
      const item = restoreCandidate;
      if (item == null) return;
      setRestoreCandidate(null);
      void launchBusy(async () => {
        const result = await restore(item.id);
        if (!result.ok) handleError(result.error);
        else {
          const r = result.value;
          showToast(
            isAlreadyUpToDate(r)
              ? t('import_up_to_date')
              : t('drive_backup_restored', r.transactionsImported, r.accountsImported, r.categoriesImported),
          );
          if (launchedFromOnboarding) restoredFromOnboarding(r);
        }
      });
    },
  };
}
