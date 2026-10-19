import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import * as Semaphore from 'effect/Semaphore';
import { Directory, File } from 'expo-file-system';
import { Context } from '@ivy/android/content/Context';
import { Uri } from '@ivy/android/net/Uri';
import { Timber } from '@ivy/android/util/Log';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import type { ImportResult } from '@ivy/data/backup/ImportResult';
import { injectable } from '@ivy/di/Hilt';
import { DateTimeFormatter, Instant } from '@ivy/java/time';
import { drop, sortedByDescending } from '@ivy/kotlin/collections';
import { tryCatch, tryFinally } from '@ivy/kotlin/coroutines';
import { runCatching, toLongOrNull } from '@ivy/kotlin/Kotlin';
import { DriveApiException, GoogleDriveApi, type DriveFileDto } from '../data/GoogleDriveApi';
import { DriveAuthorizer, type DriveAuthorization } from '../data/DriveAuthorizer';
import { DriveBackupPrefs } from '../data/DriveBackupPrefs';
import { DriveAutoBackupScheduler } from '../work/DriveAutoBackupScheduler';

export interface DriveBackup {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Instant | null;
  readonly sizeBytes: number | null;
}

export function DriveBackup(p: DriveBackup): DriveBackup {
  return p;
}

export type DriveBackupError = DriveBackupError.ConsentRequired | DriveBackupError.Failure;

export namespace DriveBackupError {
  /** Access was revoked or expired; the user must reconnect from the UI. */
  export interface ConsentRequired {
    readonly _tag: 'ConsentRequired';
  }

  export const ConsentRequired: ConsentRequired = { _tag: 'ConsentRequired' };

  export interface Failure {
    readonly _tag: 'Failure';
    readonly message: string;
  }

  export function Failure(p: Omit<Failure, '_tag'>): Failure {
    return { _tag: 'Failure', ...p };
  }
}

/** @Singleton */
export class DriveBackupUseCase {
  static readonly Tag = EffectContext.Service<DriveBackupUseCase>('com.ivy.drivebackup.domain.DriveBackupUseCase');
  static readonly layer: Layer.Layer<DriveBackupUseCase> = injectable(
    DriveBackupUseCase.Tag,
    () =>
      [
        Context,
        DriveAuthorizer,
        GoogleDriveApi,
        BackupDataUseCase,
        DriveBackupPrefs,
        DriveAutoBackupScheduler,
        TimeProvider,
        DispatchersProvider,
      ] as const,
    (context, authorizer, driveApi, backupDataUseCase, prefs, scheduler, timeProvider, dispatchers) =>
      new DriveBackupUseCase(
        context,
        authorizer,
        driveApi,
        backupDataUseCase,
        prefs,
        scheduler,
        timeProvider,
        dispatchers,
      ),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
    private readonly authorizer: DriveAuthorizer,
    private readonly driveApi: GoogleDriveApi,
    private readonly backupDataUseCase: BackupDataUseCase,
    private readonly prefs: DriveBackupPrefs,
    private readonly scheduler: DriveAutoBackupScheduler,
    private readonly timeProvider: TimeProvider,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  // Manual and automatic backups/restores must never run at the same time
  private readonly mutex = Semaphore.makeUnsafe(1);

  /**
   * Call once the user has granted access (from [DriveAuthorizer]).
   */
  onAuthorized(accessToken: string): Effect.Effect<Result.Result<void, DriveBackupError>> {
    return this.driveCatching(() =>
      Effect.gen({ self: this }, function* () {
        const email = yield* tryCatch(this.driveApi.accountEmail(accessToken), (e) => {
          if (!(e instanceof DriveApiException)) return Effect.die(e);
          Timber.w(e, "Couldn't fetch the Google account email");
          return Effect.succeed(null);
        });
        yield* this.prefs.setConnected(/* accountEmail = */ email);
      }),
    );
  }

  backup(): Effect.Effect<Result.Result<DriveBackup, DriveBackupError>> {
    return this.mutex.withPermits(1)(
      Effect.gen({ self: this }, function* () {
        const result = yield* this.driveCatching(() =>
          // withContext(dispatchers.io)
          Effect.gen({ self: this }, function* () {
            const now = this.timeProvider.utcNow();
            const name = `IvyWalletBackup_${DriveBackupUseCase.BACKUP_NAME_FORMAT.format(this.timeProvider.localNow())}.zip`;
            const file = new File(this.workDir(), name);
            return yield* tryFinally(
              Effect.gen({ self: this }, function* () {
                yield* this.backupDataUseCase.exportToFile(/* zipFileUri = */ Uri.fromFile(file.uri));
                const uploaded = yield* this.withAccessToken((token) =>
                  this.driveApi.upload(/* accessToken = */ token, /* name = */ name, /* file = */ file),
                );
                yield* this.deleteOldBackups();
                yield* this.prefs.setBackupSucceeded(/* at = */ now);
                return this.toDomain(uploaded);
              }),
              () => deleteFile(file),
            );
          }),
        );
        // .onLeft { error -> … }
        if (Result.isFailure(result)) {
          const error = result.failure;
          if (error._tag === 'Failure') {
            yield* this.prefs.setBackupFailed(error.message);
          }
        }
        return result;
      }),
    );
  }

  listBackups(): Effect.Effect<Result.Result<DriveBackup[], DriveBackupError>> {
    return this.driveCatching(() =>
      Effect.gen({ self: this }, function* () {
        const files = yield* this.withAccessToken((token) => this.driveApi.listFiles(token));
        return sortedByDescending(
          files.filter((it) => it.name.endsWith(DriveBackupUseCase.BACKUP_EXTENSION)).map((it) => this.toDomain(it)),
          (it) => it.createdAt,
        );
      }),
    );
  }

  /**
   * Imports the backup on top of the existing data, the same way as importing a backup file:
   * accounts and categories with matching names are merged, everything else is added.
   */
  restore(backupId: string): Effect.Effect<Result.Result<ImportResult, DriveBackupError>> {
    return this.mutex.withPermits(1)(
      this.driveCatching(() =>
        // withContext(dispatchers.io)
        Effect.gen({ self: this }, function* () {
          const file = new File(this.workDir(), `restore_${backupId}${DriveBackupUseCase.BACKUP_EXTENSION}`);
          return yield* tryFinally(
            Effect.gen({ self: this }, function* () {
              yield* this.withAccessToken((token) =>
                this.driveApi.download(/* accessToken = */ token, /* fileId = */ backupId, /* destination = */ file),
              );
              return yield* this.backupDataUseCase.importBackupFile(
                /* backupFileUri = */ Uri.fromFile(file.uri),
                () => Effect.void,
              );
            }),
            () => deleteFile(file),
          );
        }),
      ),
    );
  }

  setAutoBackupEnabled(enabled: boolean): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.prefs.setAutoBackupEnabled(enabled);
      if (enabled) this.scheduler.schedule();
      else this.scheduler.cancel();
    });
  }

  /**
   * Revokes Ivy Wallet's Drive access and forgets the account.
   * Backups already in Drive are kept so the user can restore them after reconnecting.
   */
  disconnect(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this.scheduler.cancel();
      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          const authorization: DriveAuthorization = yield* this.authorizer.authorize();
          if (authorization._tag === 'Granted') {
            yield* this.driveApi.revoke(authorization.accessToken);
            yield* this.authorizer.invalidate(authorization.accessToken);
          }
          // NOTE(port): not in Kotlin — the sign-in library keeps a local account (see DriveAuthorizer).
          yield* this.authorizer.signOut();
        }),
        (e) => {
          // Best-effort: the user can also remove access from their Google Account settings
          Timber.w(e, 'Failed to revoke Google Drive access');
        },
      );
      yield* this.prefs.clear();
    });
  }

  private deleteOldBackups(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const listed = Result.getOrNull(yield* this.listBackups());
      const outdated = listed != null ? drop(listed, DriveBackupUseCase.MAX_BACKUPS) : null;
      if (outdated == null) return;
      for (const backup of outdated) {
        yield* tryCatch(
          this.withAccessToken((token) => this.driveApi.delete(token, backup.id)),
          (e) => {
            Timber.w(e, `Failed to delete old Drive backup ${backup.name}`);
          },
        );
      }
    });
  }

  /**
   * Runs [block] with a fresh access token, retrying once with a new token
   * if Google rejects the cached one.
   */
  private withAccessToken<T>(block: (token: string) => Effect.Effect<T>): Effect.Effect<T> {
    return Effect.gen({ self: this }, function* () {
      const token = yield* this.accessToken();
      return yield* tryCatch(block(token), (e) =>
        Effect.gen({ self: this }, function* () {
          if (!(e instanceof DriveApiException)) return yield* Effect.die(e);
          if (e.statusCode !== DriveBackupUseCase.HTTP_UNAUTHORIZED) return yield* Effect.die(e);
          yield* this.authorizer.invalidate(token);
          return yield* block(yield* this.accessToken());
        }),
      );
    });
  }

  private accessToken(): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      const authorization = yield* this.authorizer.authorize();
      switch (authorization._tag) {
        case 'Granted':
          return authorization.accessToken;
        case 'ConsentRequired': {
          yield* this.prefs.setNeedsReconnect();
          return yield* Effect.die(new ConsentRequiredException());
        }
      }
    });
  }

  private driveCatching<T>(block: () => Effect.Effect<T>): Effect.Effect<Result.Result<T, DriveBackupError>> {
    return tryCatch(
      Effect.map(Effect.suspend(block), (it): Result.Result<T, DriveBackupError> => Result.succeed(it)),
      (e): Result.Result<T, DriveBackupError> => {
        Timber.e(e, 'Google Drive backup error');
        if (e instanceof ConsentRequiredException) {
          return Result.fail(DriveBackupError.ConsentRequired);
        }
        return Result.fail(DriveBackupError.Failure({ message: errorMessage(e) }));
      },
    );
  }

  private workDir(): Directory {
    // Not cacheDir: BackupDataUseCase wipes the whole cache directory after export/import
    const dir = new Directory(noBackupFilesDir(this.context), 'drive_backup');
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    return dir;
  }

  private toDomain(self: DriveFileDto): DriveBackup {
    return DriveBackup({
      id: self.id,
      name: self.name,
      createdAt:
        self.createdTime != null ? runCatching(() => Instant.parse(nnString(self.createdTime))).getOrNull() : null,
      sizeBytes: toLongOrNull(self.size),
    });
  }

  static readonly MAX_BACKUPS = 10;
  private static readonly BACKUP_EXTENSION = '.zip';
  private static readonly HTTP_UNAUTHORIZED = 401;
  private static readonly BACKUP_NAME_FORMAT = DateTimeFormatter.ofPattern('yyyy-MM-dd_HH-mm-ss');
}

class ConsentRequiredException extends Error {
  constructor() {
    super('Google Drive access must be granted again');
    this.name = 'ConsentRequiredException';
  }
}

/** `e.message ?: e::class.java.simpleName` */
function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message !== '' ? e.message : e.name;
  return String(e);
}

function nnString(s: string | null): string {
  return s ?? '';
}

/** `file.delete()` (no exception when the file doesn't exist) */
function deleteFile(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // java.io.File.delete() returns false instead of throwing
  }
}

/**
 * NOTE(port): `context.noBackupFilesDir` (`/data/data/<pkg>/no_backup`) isn't in the runtime `Context`; it's the
 * sibling of `filesDir`, like `Context.databasesDir`.
 */
function noBackupFilesDir(context: Context): string {
  return `${context.filesDir.replace(/\/files$/, '')}/no_backup`;
}
