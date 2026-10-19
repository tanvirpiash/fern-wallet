import * as Effect from 'effect/Effect';
import * as PubSub from 'effect/PubSub';
import * as EffectResult from 'effect/Result';
import * as Stream from 'effect/Stream';
import { router } from 'expo-router';
import { CSVReaderBuilder, StringReader, type LineValidator, type RowValidator } from '@ivy/com/opencsv';
import { mutableStateOf, produceState, remember } from '@ivy/compose/runtime';
import { ViewModel, viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { FileSystem } from '@ivy/data/file/FileSystem';
import { type Charset, Charsets } from '@ivy/java/nio/charset';
import { CSVImporterV2 } from '@ivy/importdata/csv/domain/CSVImporterV2';
import { SAMPLE_SIZE, parseStatus } from '@ivy/importdata/csv/domain/ParseStatus';
import {
  parseAccount,
  parseAccountCurrency,
  parseAmount,
  parseCategory,
  parseDate,
  parseDescription,
  parseTitle,
  parseToAccount,
  parseToAccountCurrency,
  parseTransactionType,
} from '@ivy/importdata/csv/domain/ParseFields';
import { Unit } from '@ivy/kotlin/Kotlin';
import { type ImmutableList, drop, take, toImmutableList } from '@ivy/kotlin/collections';
import { roundToInt } from '@ivy/kotlin/math';
import { uiThread } from '@ivy/legacy/utils/MVVMExt';
import type { CSVEvent } from './CSVEvent';
import {
  CSVRow,
  CSVState,
  ColumnMapping,
  DateMetadata,
  ImportantFields,
  MappingStatus,
  OptionalFields,
  TransferFields,
  TrnTypeMetadata,
  UIState,
} from './CSVState';

/** `"""…""".trimIndent()` */
function trimIndent(s: string): string {
  const lines = s.split('\n');
  if (lines.length > 0 && lines[0].trim() === '') lines.shift();
  if (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  const indents = lines.filter((l) => l.trim() !== '').map((l) => l.length - l.trimStart().length);
  const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

// @HiltViewModel
export class CSVViewModel extends ViewModel {
  // NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `nav: Navigation` dependency is gone; navigation
  // goes through `router`.
  static readonly make = viewModelFactory(
    () => [FileSystem, CSVImporterV2] as const,
    (fileReader, csvImporter) => new CSVViewModel(fileReader, csvImporter),
  );
  static readonly deps = viewModelDeps(() => [FileSystem, CSVImporterV2]);

  constructor(
    private readonly fileReader: FileSystem,
    private readonly csvImporter: CSVImporterV2,
  ) {
    super();
    this.init();
  }

  private readonly columns = mutableStateOf<CSVRow | null>(null);
  private readonly csv = mutableStateOf<ImmutableList<CSVRow> | null>(null);

  // region Important fields
  private readonly amount = mutableStateOf(
    ColumnMapping<number>({
      ivyColumn: 'Amount',
      helpInfo: 'The amount of the transactions, a positive number. Negative numbers will be made positive.',
      name: '',
      index: -1,
      metadata: 1,
      required: true,
    }),
  );
  private readonly type = mutableStateOf(
    ColumnMapping<TrnTypeMetadata>({
      ivyColumn: 'Transaction Type',
      helpInfo: trimIndent(`
                Select the column that determines the transaction type.
                The type of the transaction. Can be Income, Expense or a Transfer.
                If the type is determined by the transaction's amount -> simply select the
                amount column and we'll do our best to match it automatically.
            `),
      name: '',
      index: -1,
      required: true,
      metadata: TrnTypeMetadata({
        income: '',
        expense: '',
        transfer: null,
      }),
    }),
  );
  private readonly date = mutableStateOf(
    ColumnMapping<DateMetadata>({
      ivyColumn: 'Date',
      helpInfo: trimIndent(`
                The date of the transaction. To help us parse it just tell us
                whether the Date or the Month comes first.
            `),
      name: '',
      index: -1,
      required: true,
      metadata: DateMetadata.DateFirst,
    }),
  );
  private readonly account = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'Account',
      helpInfo: trimIndent(`
                The account of the transaction.
            `),
      name: '',
      index: -1,
      required: true,
      metadata: Unit,
    }),
  );
  private readonly accountCurrency = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'Account Currency',
      helpInfo: trimIndent(`
                The currency of the account that made the transaction.
                In Ivy Wallet, transactions don't have a currency but inherit
                the ones from their account.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  // endregion

  // region Transfer fields
  private readonly toAccount = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'To Account',
      helpInfo: trimIndent(`
                The account receiving the transfer.
                If you skip it, transfers won't be imported.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  private readonly toAccountCurrency = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'To Account Currency',
      helpInfo: trimIndent(`
                The currency of the account that receives the transfer.
                Skip it if there's no such.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  private readonly toAmount = mutableStateOf(
    ColumnMapping<number>({
      ivyColumn: 'To Amount',
      helpInfo: trimIndent(`
                The amount that the "To Account" will receive".
                Skip it if there's no such.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: 1,
    }),
  );
  // endregion

  // region Optional fields
  private readonly category = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'Category',
      helpInfo: trimIndent(`
                The category of the transaction.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  private readonly title = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'Title',
      helpInfo: trimIndent(`
                The title of the transaction.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  private readonly description = mutableStateOf(
    ColumnMapping<void>({
      ivyColumn: 'Description',
      helpInfo: trimIndent(`
                The description of the transaction.
            `),
      name: '',
      index: -1,
      required: false,
      metadata: Unit,
    }),
  );
  // endregion

  private readonly uiStateValue = mutableStateOf<UIState>(UIState.Idle);

  /**
   * `@Composable fun uiState(): CSVState` — call during a `composable` render (uses hooks).
   * NOTE(port): the private `uiState` state field is named `uiStateValue` (TS can't overload a field and a method).
   */
  uiState(): CSVState {
    const csv = this.csv.value;
    const sampleCSV = remember(
      () =>
        // drop the header
        csv != null ? take(drop(csv, 1), SAMPLE_SIZE) : null,
      [csv],
    );

    const important = this.importantFields(sampleCSV);
    return CSVState({
      uiState: this.uiStateValue.value,
      columns: this.columns.value,
      csv: csv,
      important: important,
      transfer: this.transferFields(sampleCSV),
      optional: this.optionalFields(sampleCSV),
      continueEnabled: this.continueEnabled(important),
    });
  }

  // @Composable
  private continueEnabled(important: ImportantFields | null): boolean {
    return (
      important != null &&
      important.accountStatus.success &&
      important.amountStatus.success &&
      important.typeStatus.success &&
      important.dateStatus.success
    );
  }

  // @Composable
  private importantFields(sampleCSV: readonly CSVRow[] | null): ImportantFields | null {
    const amount = this.amount.value;
    const type = this.type.value;
    const date = this.date.value;
    const account = this.account.value;
    const accountCurrency = this.accountCurrency.value;
    return produceState<ImportantFields | null>(
      null, // initialValue
      [sampleCSV, amount, type, date, account, accountCurrency],
      (state) =>
        Effect.sync(() => {
          // withContext(Dispatchers.Default)
          const result =
            sampleCSV != null
              ? ImportantFields({
                  amount: amount,
                  amountStatus: parseStatus(sampleCSV, amount, parseAmount),
                  type: type,
                  typeStatus: parseStatus(sampleCSV, type, parseTransactionType),
                  date: date,
                  dateStatus: parseStatus(sampleCSV, date, parseDate),
                  account: account,
                  accountStatus: parseStatus(sampleCSV, account, parseAccount),
                  accountCurrency: accountCurrency,
                  accountCurrencyStatus: parseStatus(sampleCSV, accountCurrency, parseAccountCurrency),
                })
              : null;
          state.value = result;
        }),
    ).value;
  }

  // @Composable
  private transferFields(sampleCSV: readonly CSVRow[] | null): TransferFields | null {
    const toAccount = this.toAccount.value;
    const toAccountCurrency = this.toAccountCurrency.value;
    const toAmount = this.toAmount.value;
    return produceState<TransferFields | null>(
      null, // initialValue
      [sampleCSV, toAccount, toAccountCurrency, toAmount],
      (state) =>
        Effect.sync(() => {
          // withContext(Dispatchers.Default)
          const result =
            sampleCSV != null
              ? TransferFields({
                  toAccount: toAccount,
                  toAccountStatus: parseStatus(sampleCSV, toAccount, parseToAccount),
                  toAccountCurrency: toAccountCurrency,
                  toAccountCurrencyStatus: parseStatus(sampleCSV, toAccountCurrency, parseToAccountCurrency),
                  toAmount: toAmount,
                  toAmountStatus: parseStatus(sampleCSV, toAmount, parseAmount),
                })
              : null;
          state.value = result;
        }),
    ).value;
  }

  // @Composable
  private optionalFields(sampleCSV: readonly CSVRow[] | null): OptionalFields | null {
    const category = this.category.value;
    const title = this.title.value;
    const description = this.description.value;
    return produceState<OptionalFields | null>(
      null, // initialValue
      [sampleCSV, category, title, description],
      (state) =>
        Effect.sync(() => {
          // withContext(Dispatchers.Default)
          const result =
            sampleCSV != null
              ? OptionalFields({
                  category: category,
                  categoryStatus: parseStatus(sampleCSV, category, parseCategory),
                  title: title,
                  titleStatus: parseStatus(sampleCSV, title, parseTitle),
                  description: description,
                  descriptionStatus: parseStatus(sampleCSV, description, parseDescription),
                })
              : null;
          state.value = result;
        }),
    ).value;
  }

  private handleEvent(event: CSVEvent): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      switch (event._tag) {
        case 'FilePicked':
          yield* this.handleFilePicked(event);
          break;
        case 'AmountMultiplier': {
          this.amount.value = {
            ...this.amount.value,
            metadata: event.multiplier,
          };
          break;
        }

        case 'DataMetaChange': {
          this.date.value = {
            ...this.date.value,
            metadata: event.meta,
          };
          break;
        }

        case 'MapAccount': {
          this.account.value = {
            ...this.account.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapAccountCurrency': {
          this.accountCurrency.value = {
            ...this.accountCurrency.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapAmount': {
          this.amount.value = {
            ...this.amount.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapDate': {
          this.date.value = {
            ...this.date.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapType': {
          this.type.value = {
            ...this.type.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'TypeMetaChange': {
          this.type.value = {
            ...this.type.value,
            metadata: event.meta,
          };
          break;
        }

        case 'MapCategory': {
          this.category.value = {
            ...this.category.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapDescription': {
          this.description.value = {
            ...this.description.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapTitle': {
          this.title.value = {
            ...this.title.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapToAccount': {
          this.toAccount.value = {
            ...this.toAccount.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'MapToAccountCurrency': {
          this.toAccountCurrency.value = {
            ...this.toAccountCurrency.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'Continue':
          yield* this.handleContinue();
          break;
        case 'MapToAmount': {
          this.toAmount.value = {
            ...this.toAmount.value,
            index: event.index,
            name: event.name,
          };
          break;
        }

        case 'ToAmountMetaChange': {
          this.toAmount.value = {
            ...this.toAmount.value,
            metadata: event.multiplier,
          };
          break;
        }

        case 'ResetState': {
          this.uiStateValue.value = UIState.Idle;
          break;
        }

        case 'FinishImport': {
          this.handleFinishImport(event);
          break;
        }
      }
    });
  }

  // region Import CSV
  private handleFilePicked(event: CSVEvent.FilePicked): Effect.Effect<void> {
    // withContext(Dispatchers.IO)
    return Effect.sync(() => {
      this.importCSV(event.uri, /* normalizeCSV = */ false);
      const columnsSize = this.columns.value?.values?.length ?? null;
      if (columnsSize != null && columnsSize < 3) {
        this.importCSV(event.uri, /* normalizeCSV = */ true);
      }
      const csv = this.csv.value;
      this.csv.value =
        csv != null
          ? toImmutableList(
              csv.map((row) => ({
                ...row,
                values: row.values.map((it) => it.trim()),
              })),
            )
          : null;
    });
  }

  /** NOTE(port): `android.net.Uri` → its string form */
  private importCSV(uri: string, normalizeCSV: boolean): void {
    try {
      const rows = this.processFile(uri, normalizeCSV);
      this.csv.value = rows != null ? toImmutableList(rows) : null;
      this.columns.value = this.csv.value?.[0] ?? null;
    } catch (e) {
      console.error(e); // e.printStackTrace()
    }
  }

  private processFile(uri: string, normalizeCSV = false, charset: Charset = Charsets.UTF_8): readonly CSVRow[] | null {
    try {
      const fileContent = EffectResult.getOrNull(this.fileReader.read(uri, charset));
      if (fileContent == null) return null;
      const parsed = this.parseCSV(fileContent, normalizeCSV);
      return parsed.length > 0 ? parsed : null;
    } catch {
      if (charset !== Charsets.UTF_16) {
        return this.processFile(uri, normalizeCSV, Charsets.UTF_16);
      }
      return null;
    }
  }

  private parseCSV(csv: string, normalizeCSV: boolean): readonly CSVRow[] {
    const finalCSV = normalizeCSV ? csv.replaceAll(',', ' ').replaceAll(';', ',') : csv;
    const csvReader = new CSVReaderBuilder(new StringReader(finalCSV))
      .withLineValidator({
        isValid(line: string | null): boolean {
          return true;
        },

        validate(line: string | null): void {
          // do nothing
        },
      } satisfies LineValidator)
      .withRowValidator({
        isValid(row: readonly string[] | null): boolean {
          return true;
        },

        validate(row: readonly string[] | null): void {
          // do nothing
        },
      } satisfies RowValidator)
      .build();

    return csvReader.readAll().map((it) => CSVRow({ values: [...it] }));
  }
  // endregion

  private handleContinue(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const csv = this.csv.value;
      if (csv == null) return;
      const emptyStatus = MappingStatus({ sampleValues: [], success: false });

      // withContext(Dispatchers.IO)
      const result = yield* this.csvImporter.import(
        csv,
        ImportantFields({
          amount: this.amount.value,
          date: this.date.value,
          type: this.type.value,
          account: this.account.value,
          accountCurrency: this.accountCurrency.value,
          amountStatus: emptyStatus,
          dateStatus: emptyStatus,
          accountStatus: emptyStatus,
          typeStatus: emptyStatus,
          accountCurrencyStatus: emptyStatus,
        }), // importantFields
        TransferFields({
          toAccount: this.toAccount.value,
          toAccountCurrency: this.toAccountCurrency.value,
          toAmount: this.toAmount.value,
          toAmountStatus: emptyStatus,
          toAccountStatus: emptyStatus,
          toAccountCurrencyStatus: emptyStatus,
        }), // transferFields
        OptionalFields({
          category: this.category.value,
          title: this.title.value,
          description: this.description.value,
          categoryStatus: emptyStatus,
          titleStatus: emptyStatus,
          descriptionStatus: emptyStatus,
        }), // optionalFields
        (progressPercent) =>
          uiThread(() =>
            Effect.sync(() => {
              this.uiStateValue.value = UIState.Processing({
                percent: roundToInt(progressPercent * 100),
              });
            }),
          ), // onProgress
      );
      this.uiStateValue.value = UIState.Result({ importResult: result });
    });
  }

  private handleFinishImport(event: CSVEvent.FinishImport): void {
    if (event.launchedFromOnboarding) {
      const uiState = this.uiStateValue.value;
      const importSuccess = uiState._tag === 'Result' ? uiState.importResult.transactionsImported > 0 : false;
      event.onboardingViewModel.importFinished(
        importSuccess, // success
      );
      router.back();
    }

    router.back();
    this.resetState();
  }

  private resetState(): void {
    this.uiStateValue.value = UIState.Idle;
    this.csv.value = null;
    this.columns.value = null;
  }

  // region Boiler-plate
  private readonly events: PubSub.PubSub<CSVEvent> = Effect.runSync(PubSub.unbounded<CSVEvent>());

  // init { … }
  private init(): void {
    this.viewModelScope.launch(Stream.runForEach(Stream.fromPubSub(this.events), (it) => this.handleEvent(it)));
  }

  onEvent(event: CSVEvent): void {
    this.viewModelScope.launch(PubSub.publish(this.events, event));
  }
  // endregion
}
