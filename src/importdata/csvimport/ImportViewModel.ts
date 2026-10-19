import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { router } from 'expo-router';
import type { Context } from '@ivy/android/content/Context';
import { Timber } from '@ivy/android/util/Log';
import { getFileName } from '@ivy/base/legacy/FileUtil';
import { type MutableState, type State, mutableStateOf } from '@ivy/compose/runtime';
import { ViewModel, viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { ImportResult } from '@ivy/data/backup/ImportResult';
import { FileSystem } from '@ivy/data/file/FileSystem';
import { Charsets } from '@ivy/java/nio/charset';
import { TestIdlingResource } from '@ivy/frp/test/TestIdlingResource';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { CSVImporter } from '@ivy/legacy/domain/deprecated/logic/csv/CSVImporter';
import { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';
import { asLiveData, ioThread, uiThread } from '@ivy/legacy/utils/MVVMExt';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { getOrNull, persistentListOf } from '@ivy/kotlin/collections';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { roundToInt } from '@ivy/kotlin/math';
import type { ImportScreen } from '@ivy/navigation/Screens';
import type { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import { CSVMapper } from '@ivy/wallet/domain/deprecated/logic/csv/CSVMapper';
import { CSVNormalizer } from '@ivy/wallet/domain/deprecated/logic/csv/CSVNormalizer';
import { ImportStep } from './ImportStep';

/**
 * NOTE(port): `MutableLiveData<T>` → Compose `MutableState<T | null>` (initially `null`, like an unset LiveData);
 * `asLiveData()` returns it as a read-only `State`. The UI reads `.value` (`observeAsState(initial)` →
 * `viewModel.x.value ?? initial`) inside a `composable`, which re-renders on change.
 */
// @HiltViewModel
export class ImportViewModel extends ViewModel {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone (navigation
  // goes through `router`); the back handler Kotlin registers in `nav.onBackPressed[screen]` is exposed as
  // `onBackPressed()` (the screen wires it with `useBackHandler`).
  static readonly make = viewModelFactory(
    () => [IvyWalletCtx, FileSystem, CSVNormalizer, CSVMapper, CSVImporter, BackupDataUseCase] as const,
    (ivyContext, fileReader, csvNormalizer, csvMapper, csvImporter, backupDataUseCase) =>
      new ImportViewModel(ivyContext, fileReader, csvNormalizer, csvMapper, csvImporter, backupDataUseCase),
  );
  static readonly deps = viewModelDeps(() => [
    IvyWalletCtx,
    FileSystem,
    CSVNormalizer,
    CSVMapper,
    CSVImporter,
    BackupDataUseCase,
  ]);

  constructor(
    private readonly ivyContext: IvyWalletCtx,
    private readonly fileReader: FileSystem,
    private readonly csvNormalizer: CSVNormalizer,
    private readonly csvMapper: CSVMapper,
    private readonly csvImporter: CSVImporter,
    private readonly backupDataUseCase: BackupDataUseCase,
  ) {
    super();
  }

  private readonly _importStep: MutableState<ImportStep | null> = mutableStateOf<ImportStep | null>(null);
  readonly importStep: State<ImportStep | null> = asLiveData(this._importStep);

  private readonly _importType: MutableState<ImportType | null> = mutableStateOf<ImportType | null>(null);
  readonly importType: State<ImportType | null> = asLiveData(this._importType);

  private readonly _importProgressPercent: MutableState<number | null> = mutableStateOf<number | null>(null);
  readonly importProgressPercent: State<number | null> = asLiveData(this._importProgressPercent);

  private readonly _importResult: MutableState<ImportResult | null> = mutableStateOf<ImportResult | null>(null);
  readonly importResult: State<ImportResult | null> = asLiveData(this._importResult);

  private backHandler: (() => boolean) | null = null;

  /** Kotlin `nav.onBackPressed[screen]` (set by `start`): `true` = handled; `false` when none is set. */
  onBackPressed(): boolean {
    return this.backHandler?.() ?? false;
  }

  start(_screen: ImportScreen): void {
    this.backHandler = () => {
      switch (this.importStep.value) {
        case ImportStep.IMPORT_FROM:
          return false;
        case ImportStep.INSTRUCTIONS: {
          this._importStep.value = ImportStep.IMPORT_FROM;
          return true;
        }

        case ImportStep.LOADING: {
          // do nothing, disable back
          return true;
        }

        case ImportStep.RESULT: {
          this._importStep.value = ImportStep.IMPORT_FROM;
          return true;
        }

        case null:
          return false;
      }
    };
  }

  // @ExperimentalStdlibApi
  uploadFile(context: Context): void {
    const importType = this.importType.value;
    if (importType == null) return;

    this.ivyContext.openFile((fileUri) => {
      this.viewModelScope.launch(
        Effect.gen({ self: this }, function* () {
          TestIdlingResource.increment();

          this._importStep.value = ImportStep.LOADING;

          this._importResult.value = (yield* this.hasCSVExtension(context, fileUri))
            ? yield* this.restoreCSVFile(fileUri, importType)
            : yield* this.backupDataUseCase.importBackupFile(
                fileUri, // backupFileUri
                (progressPercent) =>
                  uiThread(() =>
                    Effect.sync(() => {
                      this._importProgressPercent.value = roundToInt(progressPercent * 100);
                    }),
                  ),
              );

          this._importStep.value = ImportStep.RESULT;

          TestIdlingResource.decrement();
        }),
      );
    });
  }

  // @ExperimentalStdlibApi
  /** NOTE(port): `android.net.Uri` → its string form */
  private restoreCSVFile(fileUri: string, importType: ImportType): Effect.Effect<ImportResult> {
    return ioThread(() =>
      Effect.gen({ self: this }, function* () {
        const rawCSV = Result.getOrNull(
          this.fileReader.read(
            fileUri, // uri
            importType === ImportType.IVY ? Charsets.UTF_16 : Charsets.UTF_8, // charset
          ),
        );
        if (rawCSV == null || isBlank(rawCSV)) {
          return ImportResult({
            rowsFound: 0,
            transactionsImported: 0,
            accountsImported: 0,
            categoriesImported: 0,
            failedRows: persistentListOf(),
          });
        }

        const normalizedCSV = this.csvNormalizer.normalize(
          rawCSV, // rawCSV
          importType, // importType
        );

        const mapping = this.csvMapper.mapping(
          importType, // type
          getOrNull(normalizedCSV.split('\n'), 0), // headerRow
        );

        return yield* tryCatch(
          Effect.gen({ self: this }, function* () {
            const result = yield* this.csvImporter.import(
              normalizedCSV, // csv
              mapping, // rowMapping
              (progressPercent) =>
                uiThread(() =>
                  Effect.sync(() => {
                    this._importProgressPercent.value = roundToInt(progressPercent * 100);
                  }),
                ), // onProgress
            );

            if (result.failedRows.length > 0) {
              // NOTE(port): Kotlin prints the list's `toString()`; JSON is used instead.
              Timber.e(`Import failed rows: ${JSON.stringify(result.failedRows)}`);
            }

            return result;
          }),
          (e) => {
            console.error(e); // e.printStackTrace()
            return ImportResult({
              rowsFound: 0,
              transactionsImported: 0,
              accountsImported: 0,
              categoriesImported: 0,
              failedRows: persistentListOf(),
            });
          },
        );
      }),
    );
  }

  setImportType(importType: ImportType): void {
    this._importType.value = importType;
    this._importStep.value = ImportStep.INSTRUCTIONS;
  }

  skip(screen: ImportScreen, onboardingViewModel: OnboardingViewModel): void {
    if (screen.launchedFromOnboarding) {
      onboardingViewModel.importSkip();
    }

    router.back();
    this.resetState();
  }

  finish(screen: ImportScreen, onboardingViewModel: OnboardingViewModel): void {
    if (screen.launchedFromOnboarding) {
      const transactionsImported = this.importResult.value?.transactionsImported ?? null;
      const importSuccess = transactionsImported != null ? transactionsImported > 0 : false;
      onboardingViewModel.importFinished(
        importSuccess, // success
      );
    }

    router.back();
    this.resetState();
  }

  private resetState(): void {
    this._importStep.value = ImportStep.IMPORT_FROM;
  }

  /** NOTE(port): `android.net.Uri` → its string form */
  private hasCSVExtension(context: Context, fileUri: string): Effect.Effect<boolean> {
    return ioThread(() =>
      Effect.sync(() => {
        const fileName = getFileName(context, fileUri);
        return fileName != null ? fileName.toLowerCase().endsWith('.csv') : false;
      }),
    );
  }
}
