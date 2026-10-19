import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Result from 'effect/Result';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { injectable } from '@ivy/di/Hilt';
import { DecimalFormat, DecimalFormatSymbols } from '@ivy/java/text';
import { DateTimeFormatter, Instant } from '@ivy/java/time';
import { Locale } from '@ivy/java/util';
import { associateBy, joinToString } from '@ivy/kotlin/collections';
import { nn } from '@ivy/kotlin/Kotlin';
import { FileSystem } from '@ivy/data/file/FileSystem';
import type { Account, AccountId } from '@ivy/data/model/Account';
import type { Category, CategoryId } from '@ivy/data/model/Category';
import type { Expense, Income, Transaction, Transfer } from '@ivy/data/model/Transaction';
import { NonNegativeDouble, toNonNegative } from '@ivy/data/model/primitive/NonNegativeDouble';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { IvyCsvRow } from './IvyCsvRow';

export class ExportCsvUseCase {
  static readonly Tag = Context.Service<ExportCsvUseCase>('com.ivy.domain.usecase.csv.ExportCsvUseCase');
  static readonly layer: Layer.Layer<ExportCsvUseCase> = injectable(
    ExportCsvUseCase.Tag,
    () =>
      [
        AccountRepository,
        CategoryRepository,
        TransactionRepository,
        DispatchersProvider,
        FileSystem,
        TimeConverter,
      ] as const,
    (accountRepository, categoryRepository, transactionRepository, dispatchers, fileSystem, timeConverter) =>
      new ExportCsvUseCase(
        accountRepository,
        categoryRepository,
        transactionRepository,
        dispatchers,
        fileSystem,
        timeConverter,
      ),
  );

  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly dispatchers: DispatchersProvider,
    private readonly fileSystem: FileSystem,
    private readonly timeConverter: TimeConverter,
  ) {}

  /**
   * NOTE(port): `outputFile: Uri` → its string form; `exportScope: suspend TransactionRepository.() -> List<Transaction>`
   * → a function taking the repository (the receiver) and returning an Effect.
   */
  exportToFile(
    outputFile: string,
    exportScope: (self: TransactionRepository) => Effect.Effect<readonly Transaction[]> = () =>
      this.transactionRepository.findAll(),
  ): Effect.Effect<Result.Result<void, FileSystem.Failure>> {
    // withContext(dispatchers.io)
    return Effect.gen({ self: this }, function* () {
      const csv = yield* this.exportCsv(exportScope);
      return this.fileSystem.writeToFile(outputFile, csv);
    });
  }

  exportCsv(
    exportScope: (self: TransactionRepository) => Effect.Effect<readonly Transaction[]>,
  ): Effect.Effect<string> {
    // withContext(dispatchers.io)
    return Effect.gen({ self: this }, function* () {
      const transactions: readonly Transaction[] = yield* exportScope(this.transactionRepository);
      const accountsMap = associateBy(yield* this.accountRepository.findAll(), (it: Account) => it.id);
      const categoriesMap = associateBy(yield* this.categoryRepository.findAll(), (it: Category) => it.id);

      let out = '';
      out += joinToString(IvyCsvRow.Columns, ExportCsvUseCase.CSV_SEPARATOR);
      out += ExportCsvUseCase.NEWLINE;
      for (const trn of transactions) {
        out += this.toCsvString(this.toIvyCsvRow(trn), accountsMap, categoriesMap);
        out += ExportCsvUseCase.NEWLINE;
      }
      return out;
    });
  }

  private toCsvString(
    self: IvyCsvRow,
    accountsMap: ReadonlyMap<AccountId, Account>,
    categoriesMap: ReadonlyMap<CategoryId, Category>,
  ): string {
    return this.csvRow((row) => {
      // Date
      row.csvAppend(self.date != null ? this.csvFormat(self.date, this.timeConverter) : null);
      // Title
      row.csvAppend(self.title?.value ?? null);
      // Category
      row.csvAppend(self.category != null ? (categoriesMap.get(self.category)?.name?.value ?? null) : null);
      // Account
      row.csvAppend(accountsMap.get(self.account)?.name?.value ?? null);
      // Amount
      row.csvAppend(this.csvFormat(self.amount.value));
      // Currency
      row.csvAppend(self.currency.code);
      // Type
      row.csvAppend(self.type);
      // Transfer Amount
      row.csvAppend(self.transferAmount != null ? this.csvFormat(self.transferAmount.value) : null);
      // Transfer Currency
      row.csvAppend(self.transferCurrency?.code ?? null);
      // To Account
      row.csvAppend(self.toAccountId != null ? (accountsMap.get(self.toAccountId)?.name?.value ?? null) : null);
      // Receive Amount
      row.csvAppend(self.receiveAmount != null ? this.csvFormat(self.receiveAmount.value) : null);
      // Receive Currency
      row.csvAppend(self.receiveCurrency?.code ?? null);
      // Description
      row.csvAppend(self.description?.value ?? null);
      // Due Date
      row.csvAppend(self.dueData != null ? this.csvFormat(self.dueData, this.timeConverter) : null);
      // ID
      row.csvAppend(self.id.value.toString());
    });
  }

  // @OptIn(ExperimentalTypeInference::class)
  private csvRow(build: (scope: ExportCsvUseCase.CsvRowScope) => void): string {
    const columns: string[] = [];
    const rowScope: ExportCsvUseCase.CsvRowScope = {
      csvAppend: (value: string | null): void => {
        columns.push(value != null ? this.escapeCsvString(value) : '');
      },
    };
    build(rowScope);
    return joinToString(columns, ExportCsvUseCase.CSV_SEPARATOR);
  }

  private escapeCsvString(self: string): string {
    try {
      return this.escapeSpecialChars(escapeCsv(self));
    } catch {
      return this.escapeSpecialChars(self);
    }
  }

  private escapeSpecialChars(self: string): string {
    return self.replaceAll('\\', '');
  }

  private toIvyCsvRow(self: Transaction): IvyCsvRow {
    switch (self._tag) {
      case 'Expense':
        return this.expenseCsvRow(self);
      case 'Income':
        return this.incomeCsvRow(self);
      case 'Transfer':
        return this.transferCsvRow(self);
    }
  }

  private expenseCsvRow(self: Expense): IvyCsvRow {
    return IvyCsvRow({
      date: self.settled ? self.time : null,
      title: self.title,
      category: self.category,
      account: self.account,
      amount: toNonNegative(self.value.amount),
      currency: self.value.asset,
      type: TransactionType.EXPENSE,
      transferAmount: null,
      transferCurrency: null,
      toAccountId: null,
      receiveAmount: null,
      receiveCurrency: null,
      description: self.description,
      dueData: !self.settled ? self.time : null,
      id: self.id,
    });
  }

  private incomeCsvRow(self: Income): IvyCsvRow {
    return IvyCsvRow({
      date: self.settled ? self.time : null,
      title: self.title,
      category: self.category,
      account: self.account,
      amount: toNonNegative(self.value.amount),
      currency: self.value.asset,
      type: TransactionType.INCOME,
      transferAmount: null,
      transferCurrency: null,
      toAccountId: null,
      receiveAmount: null,
      receiveCurrency: null,
      description: self.description,
      dueData: !self.settled ? self.time : null,
      id: self.id,
    });
  }

  private transferCsvRow(self: Transfer): IvyCsvRow {
    return IvyCsvRow({
      date: self.settled ? self.time : null,
      title: self.title,
      category: self.category,
      account: self.fromAccount,
      amount: NonNegativeDouble.unsafe(0.0),
      currency: self.fromValue.asset,
      type: TransactionType.TRANSFER,
      transferAmount: self.fromValue.amount,
      transferCurrency: self.fromValue.asset,
      toAccountId: self.toAccount,
      receiveAmount: self.toValue.amount,
      receiveCurrency: self.toValue.asset,
      description: self.description,
      dueData: !self.settled ? self.time : null,
      id: self.id,
    });
  }

  /** `Instant.csvFormat(timeConverter)` and `Double.csvFormat()` */
  private csvFormat(self: Instant, timeConverter: TimeConverter): string;
  private csvFormat(self: number): string;
  private csvFormat(self: Instant | number, timeConverter?: TimeConverter): string {
    if (self instanceof Instant) {
      return nn(timeConverter).toLocalDateTime(self).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
    }
    const format = new DecimalFormat(ExportCsvUseCase.NUMBER_FORMAT);
    format.decimalFormatSymbols = DecimalFormatSymbols.getInstance(Locale.ENGLISH);
    return format.format(self);
  }

  // companion object
  private static readonly CSV_SEPARATOR = ',';
  private static readonly NEWLINE = '\n';
  private static readonly NUMBER_FORMAT = '#,##0.00';
}

export namespace ExportCsvUseCase {
  export interface CsvRowScope {
    csvAppend(value: string | null): void;
  }
}

/**
 * NOTE(port): `org.apache.commons.text.StringEscapeUtils.escapeCsv` — wraps the value in double quotes (doubling
 * the quotes inside) when it contains a comma, a double quote, CR or LF; otherwise returns it unchanged.
 */
function escapeCsv(input: string): string {
  if (!/[,"\r\n]/.test(input)) return input;
  return `"${input.replaceAll('"', '""')}"`;
}
