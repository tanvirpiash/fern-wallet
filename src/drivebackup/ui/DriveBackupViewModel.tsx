import * as Effect from 'effect/Effect';
import * as Queue from 'effect/Queue';
import * as Result from 'effect/Result';
import * as Stream from 'effect/Stream';
import { Timber } from '@ivy/android/util/Log';
import { Toaster } from '@ivy/base/Toaster';
import { ResourceProvider } from '@ivy/base/resource/ResourceProvider';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { mutableStateOf } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { DateTimeFormatter, FormatStyle, type Instant } from '@ivy/java/time';
import { jFormatLocale } from '@ivy/java/text';
import { Locale } from '@ivy/java/util';
import { persistentListOf, toImmutableList, type ImmutableList } from '@ivy/kotlin/collections';
import { tryCatch, tryFinally } from '@ivy/kotlin/coroutines';
import { Navigation } from '@ivy/navigation/Navigation';
import { R } from '@ivy/R';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { DriveAuthorizer, type DriveAuthorization, type PendingIntent } from '../data/DriveAuthorizer';
import { DriveBackupPrefs, type DriveBackupSettings } from '../data/DriveBackupPrefs';
import { DriveBackupUseCase, type DriveBackup, type DriveBackupError } from '../domain/DriveBackupUseCase';
import { ConnectionUi, DriveBackupItemUi, DriveBackupUiState, type DriveBackupUiEvent } from './DriveBackupStateEvent';

/** @Stable @HiltViewModel */
export class DriveBackupViewModel extends ComposeViewModel<DriveBackupUiState, DriveBackupUiEvent> {
  static readonly make = viewModelFactory(
    () =>
      [
        DriveBackupUseCase,
        DriveAuthorizer,
        DriveBackupPrefs,
        Toaster,
        ResourceProvider,
        Navigation,
        TimeProvider,
      ] as const,
    (driveBackupUseCase, authorizer, prefs, toaster, resourceProvider, navigation, timeProvider) =>
      new DriveBackupViewModel(
        driveBackupUseCase,
        authorizer,
        prefs,
        toaster,
        resourceProvider,
        navigation,
        timeProvider,
      ),
  );
  static readonly deps = viewModelDeps(() => [
    DriveBackupUseCase,
    DriveAuthorizer,
    DriveBackupPrefs,
    Toaster,
    ResourceProvider,
    Navigation,
    TimeProvider,
  ]);

  private readonly settings = mutableStateOf<DriveBackupSettings | null>(null);
  private readonly backups = mutableStateOf<ImmutableList<DriveBackupItemUi>>(persistentListOf());
  private readonly backupsLoading = mutableStateOf(false);
  private readonly busy = mutableStateOf(false);
  private readonly restoreCandidate = mutableStateOf<DriveBackupItemUi | null>(null);

  // Channel<PendingIntent>(Channel.BUFFERED)
  private readonly consentRequestsChannel = Effect.runSync(Queue.unbounded<PendingIntent>());

  /**
   * Google consent screens that the UI must launch. Results come back as
   * [DriveBackupUiEvent.ConsentResult].
   *
   * NOTE(port): `receiveAsFlow()` — each request is delivered to one collector. The UI collects it in a
   * `LaunchedEffect` and calls `pendingIntent.launch()`, then sends `ConsentResult({ granted, data })`.
   */
  readonly consentRequests: Stream.Stream<PendingIntent> = Stream.fromQueue(this.consentRequestsChannel);

  private readonly dateFormatter = DateTimeFormatter.ofLocalizedDateTime(FormatStyle.MEDIUM, FormatStyle.SHORT);

  constructor(
    private readonly driveBackupUseCase: DriveBackupUseCase,
    private readonly authorizer: DriveAuthorizer,
    private readonly prefs: DriveBackupPrefs,
    private readonly toaster: Toaster,
    private readonly resourceProvider: ResourceProvider,
    private readonly navigation: Navigation,
    private readonly timeProvider: TimeProvider,
  ) {
    super();
    // init
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        let wasUsable = false;
        yield* Stream.runForEach(this.prefs.settings, (it) =>
          Effect.gen({ self: this }, function* () {
            this.settings.value = it;
            // Load once whenever the connection becomes usable (open, connect, reconnect)
            const usable = it.connected && !it.needsReconnect;
            if (usable && !wasUsable) yield* this.loadBackups();
            wasUsable = usable;
          }),
        );
      }),
    );
  }

  /** @Composable */
  override uiState(): DriveBackupUiState {
    const settings = this.settings.value;
    let connection: ConnectionUi;
    if (settings == null || !settings.connected) connection = ConnectionUi.Disconnected;
    else if (settings.needsReconnect) connection = ConnectionUi.NeedsReconnect({ email: settings.accountEmail });
    else connection = ConnectionUi.Connected({ email: settings.accountEmail });
    const lastBackupAt = settings?.lastBackupAt ?? null;
    return DriveBackupUiState({
      connection,
      autoBackupEnabled: settings?.autoBackupEnabled ?? false,
      maxBackups: DriveBackupUseCase.MAX_BACKUPS,
      lastBackup: lastBackupAt != null ? this.formatDate(lastBackupAt) : null,
      lastError: settings?.lastError ?? null,
      backups: this.backups.value,
      backupsLoading: this.backupsLoading.value,
      busy: this.busy.value,
      restoreCandidate: this.restoreCandidate.value,
    });
  }

  override onEvent(event: DriveBackupUiEvent): void {
    switch (event._tag) {
      case 'BackClick':
        this.navigation.back();
        break;
      case 'ConnectClick':
        this.connect();
        break;
      case 'ConsentResult':
        this.handleConsentResult(event);
        break;
      case 'DisconnectClick':
        this.disconnect();
        break;
      case 'BackupNowClick':
        this.backupNow();
        break;
      case 'AutoBackupToggle':
        this.viewModelScope.launch(this.driveBackupUseCase.setAutoBackupEnabled(event.enabled));
        break;
      case 'RefreshClick':
        this.viewModelScope.launch(this.loadBackups());
        break;
      case 'RestoreClick':
        this.restoreCandidate.value = event.backup;
        break;
      case 'RestoreConfirm':
        this.restore();
        break;
      case 'RestoreDismiss':
        this.restoreCandidate.value = null;
        break;
    }
  }

  private connect(): void {
    this.launchBusy(() =>
      tryCatch(
        Effect.gen({ self: this }, function* () {
          yield* this.onAuthorization(yield* this.authorizer.authorize());
        }),
        (e) =>
          Effect.gen({ self: this }, function* () {
            Timber.e(e, 'Google Drive authorization failed');
            yield* this.showError(errorMessage(e));
          }),
      ),
    );
  }

  private handleConsentResult(event: DriveBackupUiEvent.ConsentResult): void {
    if (!event.granted) {
      this.viewModelScope.launch(this.toaster.show(R.string.drive_backup_connect_cancelled));
      return;
    }
    this.launchBusy(() =>
      tryCatch(
        Effect.gen({ self: this }, function* () {
          yield* this.onAuthorization(yield* this.authorizer.authorizationFromIntent(event.data));
        }),
        (e) =>
          Effect.gen({ self: this }, function* () {
            Timber.e(e, 'Google Drive consent failed');
            yield* this.toaster.show(R.string.drive_backup_connect_cancelled);
          }),
      ),
    );
  }

  private onAuthorization(authorization: DriveAuthorization): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      switch (authorization._tag) {
        case 'ConsentRequired': {
          yield* Queue.offer(this.consentRequestsChannel, authorization.pendingIntent);
          break;
        }

        case 'Granted': {
          // Backups load via the prefs flow once the connection is saved
          const result = yield* this.driveBackupUseCase.onAuthorized(authorization.accessToken);
          if (Result.isFailure(result)) yield* this.handleError(result.failure);
          break;
        }
      }
    });
  }

  private disconnect(): void {
    this.launchBusy(() =>
      Effect.gen({ self: this }, function* () {
        yield* this.driveBackupUseCase.disconnect();
        this.backups.value = persistentListOf();
      }),
    );
  }

  private backupNow(): void {
    this.launchBusy(() =>
      Effect.gen({ self: this }, function* () {
        const result = yield* this.driveBackupUseCase.backup();
        if (Result.isFailure(result)) yield* this.handleError(result.failure);
        if (Result.isSuccess(result)) {
          yield* this.toaster.show(R.string.drive_backup_success);
          yield* this.loadBackups();
        }
      }),
    );
  }

  private restore(): void {
    const backup = this.restoreCandidate.value;
    if (backup == null) return;
    this.restoreCandidate.value = null;
    this.launchBusy(() =>
      Effect.gen({ self: this }, function* () {
        const result = yield* this.driveBackupUseCase.restore(backup.id);
        if (Result.isFailure(result)) yield* this.handleError(result.failure);
        if (Result.isSuccess(result)) {
          const importResult = result.success;
          yield* this.toaster.show(
            this.resourceProvider.getString(
              R.string.drive_backup_restored,
              importResult.transactionsImported,
              importResult.accountsImported,
              importResult.categoriesImported,
            ),
          );
        }
      }),
    );
  }

  private loadBackups(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.backupsLoading.value = true;
      const result = yield* this.driveBackupUseCase.listBackups();
      if (Result.isFailure(result)) yield* this.handleError(result.failure);
      if (Result.isSuccess(result)) {
        this.backups.value = toImmutableList(result.success.map((it) => this.toUi(it)));
      }
      this.backupsLoading.value = false;
    });
  }

  private handleError(error: DriveBackupError): Effect.Effect<void> {
    switch (error._tag) {
      // The UI switches to the "Reconnect" state via the prefs flow
      case 'ConsentRequired':
        return Effect.void;
      case 'Failure':
        return this.showError(error.message);
    }
  }

  private showError(message: string): Effect.Effect<void> {
    return this.toaster.show(this.resourceProvider.getString(R.string.drive_backup_error, message));
  }

  private launchBusy(block: () => Effect.Effect<void>): void {
    if (this.busy.value) return;
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        this.busy.value = true;
        yield* tryFinally(Effect.suspend(block), () => {
          this.busy.value = false;
        });
      }),
    );
  }

  private toUi(self: DriveBackup): DriveBackupItemUi {
    return DriveBackupItemUi({
      id: self.id,
      createdAt: self.createdAt != null ? this.formatDate(self.createdAt) : self.name,
      size: self.sizeBytes != null ? this.formatSize(self.sizeBytes) : null,
    });
  }

  private formatDate(instant: Instant): string {
    return this.dateFormatter.format(instant.atZone(this.timeProvider.getZoneId()));
  }

  private formatSize(bytes: number): string {
    const kb = bytes / DriveBackupViewModel.BYTES_IN_KB;
    return kb < DriveBackupViewModel.BYTES_IN_KB
      ? jFormatLocale(Locale.getDefault(), '%.1f KB', kb)
      : jFormatLocale(Locale.getDefault(), '%.1f MB', kb / DriveBackupViewModel.BYTES_IN_KB);
  }

  private static readonly BYTES_IN_KB = 1024.0;
}

/** `e.message ?: e::class.java.simpleName` */
function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message !== '' ? e.message : e.name;
  return String(e);
}
