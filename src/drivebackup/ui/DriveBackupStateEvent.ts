import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Intent } from '../data/DriveAuthorizer';

/** @Immutable */
export interface DriveBackupUiState {
  readonly connection: ConnectionUi;
  readonly autoBackupEnabled: boolean;
  readonly maxBackups: number;
  readonly lastBackup: string | null;
  readonly lastError: string | null;
  readonly backups: ImmutableList<DriveBackupItemUi>;
  readonly backupsLoading: boolean;
  readonly busy: boolean;
  readonly restoreCandidate: DriveBackupItemUi | null;
}

export function DriveBackupUiState(p: DriveBackupUiState): DriveBackupUiState {
  return p;
}

/** @Immutable */
export type ConnectionUi = ConnectionUi.Disconnected | ConnectionUi.Connected | ConnectionUi.NeedsReconnect;

export namespace ConnectionUi {
  export interface Disconnected {
    readonly _tag: 'Disconnected';
  }

  export const Disconnected: Disconnected = { _tag: 'Disconnected' };

  export interface Connected {
    readonly _tag: 'Connected';
    readonly email: string | null;
  }

  export function Connected(p: Omit<Connected, '_tag'>): Connected {
    return { _tag: 'Connected', ...p };
  }

  export interface NeedsReconnect {
    readonly _tag: 'NeedsReconnect';
    readonly email: string | null;
  }

  export function NeedsReconnect(p: Omit<NeedsReconnect, '_tag'>): NeedsReconnect {
    return { _tag: 'NeedsReconnect', ...p };
  }
}

/** @Immutable */
export interface DriveBackupItemUi {
  readonly id: string;
  readonly createdAt: string;
  readonly size: string | null;
}

export function DriveBackupItemUi(p: DriveBackupItemUi): DriveBackupItemUi {
  return p;
}

export type DriveBackupUiEvent =
  | DriveBackupUiEvent.BackClick
  | DriveBackupUiEvent.ConnectClick
  | DriveBackupUiEvent.ConsentResult
  | DriveBackupUiEvent.DisconnectClick
  | DriveBackupUiEvent.BackupNowClick
  | DriveBackupUiEvent.AutoBackupToggle
  | DriveBackupUiEvent.RefreshClick
  | DriveBackupUiEvent.RestoreClick
  | DriveBackupUiEvent.RestoreConfirm
  | DriveBackupUiEvent.RestoreDismiss;

export namespace DriveBackupUiEvent {
  export interface BackClick {
    readonly _tag: 'BackClick';
  }

  export const BackClick: BackClick = { _tag: 'BackClick' };

  export interface ConnectClick {
    readonly _tag: 'ConnectClick';
  }

  export const ConnectClick: ConnectClick = { _tag: 'ConnectClick' };

  /** NOTE(port): `data: Intent?` → the consent UI's result (see `DriveAuthorizer.Intent`). */
  export interface ConsentResult {
    readonly _tag: 'ConsentResult';
    readonly granted: boolean;
    readonly data: Intent | null;
  }

  export function ConsentResult(p: Omit<ConsentResult, '_tag'>): ConsentResult {
    return { _tag: 'ConsentResult', ...p };
  }

  export interface DisconnectClick {
    readonly _tag: 'DisconnectClick';
  }

  export const DisconnectClick: DisconnectClick = { _tag: 'DisconnectClick' };

  export interface BackupNowClick {
    readonly _tag: 'BackupNowClick';
  }

  export const BackupNowClick: BackupNowClick = { _tag: 'BackupNowClick' };

  export interface AutoBackupToggle {
    readonly _tag: 'AutoBackupToggle';
    readonly enabled: boolean;
  }

  export function AutoBackupToggle(p: Omit<AutoBackupToggle, '_tag'>): AutoBackupToggle {
    return { _tag: 'AutoBackupToggle', ...p };
  }

  export interface RefreshClick {
    readonly _tag: 'RefreshClick';
  }

  export const RefreshClick: RefreshClick = { _tag: 'RefreshClick' };

  export interface RestoreClick {
    readonly _tag: 'RestoreClick';
    readonly backup: DriveBackupItemUi;
  }

  export function RestoreClick(p: Omit<RestoreClick, '_tag'>): RestoreClick {
    return { _tag: 'RestoreClick', ...p };
  }

  export interface RestoreConfirm {
    readonly _tag: 'RestoreConfirm';
  }

  export const RestoreConfirm: RestoreConfirm = { _tag: 'RestoreConfirm' };

  export interface RestoreDismiss {
    readonly _tag: 'RestoreDismiss';
  }

  export const RestoreDismiss: RestoreDismiss = { _tag: 'RestoreDismiss' };
}
