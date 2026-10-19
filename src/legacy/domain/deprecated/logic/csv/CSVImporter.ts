import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { DateTimeFormatter as JodaDateTimeFormatter } from '@js-joda/core';
import { injectable } from '@ivy/di/Hilt';
import { isBlank, isNotBlank, nn, toDoubleOrNull, toIntOrNull } from '@ivy/kotlin/Kotlin';
import { type ImmutableList, persistentListOf } from '@ivy/kotlin/collections';
import { absoluteValue } from '@ivy/kotlin/math';
import { UUID } from '@ivy/kotlin/UUID';
import { toBigDecimal } from '@ivy/java/math';
import { DateTimeFormatter, LocalDate, LocalDateTime } from '@ivy/java/time';
import { Timber } from '@ivy/android/util/Log';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { CSVRow } from '@ivy/data/backup/CSVRow';
import { ImportResult } from '@ivy/data/backup/ImportResult';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { IVY_COLOR_PICKER_COLORS_FREE } from '@ivy/design/IvyColorPicker';
import { Green, IvyDark } from '@ivy/design/l0_system/Colors';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toEntity } from '@ivy/legacy/datamodel/TransactionExt';
import { convertLocalToUTC, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import type { RowMapping } from '@ivy/wallet/domain/deprecated/logic/csv/model/RowMapping';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';
import { Account as LegacyAccount, toDomainAccount } from '@ivy/legacy/datamodel/Account';

export class CSVImporter {
  static readonly Tag = Context.Service<CSVImporter>('com.ivy.legacy.domain.deprecated.logic.csv.CSVImporter');
  static readonly layer: Layer.Layer<CSVImporter> = injectable(
    CSVImporter.Tag,
    () =>
      [
        SettingsDao,
        AccountDao,
        CategoryRepository,
        TransactionRepository,
        TransactionMapper,
        AccountRepository,
        CurrencyRepository,
        TimeConverter,
      ] as const,
    (
      settingsDao,
      accountDao,
      categoryRepository,
      transactionRepository,
      transactionMapper,
      accountRepository,
      currencyRepository,
      timeConverter,
    ) =>
      new CSVImporter(
        settingsDao,
        accountDao,
        categoryRepository,
        transactionRepository,
        transactionMapper,
        accountRepository,
        currencyRepository,
        timeConverter,
      ),
  );

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly accountDao: AccountDao,
    private readonly categoryRepository: CategoryRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly accountRepository: AccountRepository,
    private readonly currencyRepository: CurrencyRepository,
    private readonly timeConverter: TimeConverter,
  ) {}

  /** lateinit */
  accounts!: readonly LegacyAccount[];
  /** lateinit */
  categories!: readonly Category[];

  private newCategoryColorIndex = 0;
  private newAccountColorIndex = 0;

  import(
    csv: string,
    rowMapping: RowMapping,
    onProgress: (progressPercent: number) => Effect.Effect<void>,
  ): Effect.Effect<ImportResult> {
    return Effect.gen({ self: this }, function* () {
      // CSVReaderBuilder(StringReader(csv)).withSkipLines(1)
      //   .withLineValidator(<always valid>).withRowValidator(<always valid>).build()
      const rows = opencsvReadAll(csv, 1)
        .map((it) => [...it]);
      const rowsCount = rows.length;

      this.newCategoryColorIndex = 0;
      this.newAccountColorIndex = 0;

      this.accounts = (yield* this.accountDao.findAll()).map((it) => toLegacyDomain(it));
      const initialAccountsCount = this.accounts.length;

      this.categories = yield* this.categoryRepository.findAll();
      const initialCategoriesCount = this.categories.length;

      const baseCurrency = (yield* this.settingsDao.findFirst()).currency;

      const failedRows: ImmutableList<CSVRow> = persistentListOf<CSVRow>();

      // Some importers require postprocessing transactions
      // Example: Financisto separates in and out transfers
      const mappedTransactions: Transaction[] = [];
      for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        const progressPercent = rowsCount > 0 ? index / rowsCount : 0.0;
        yield* onProgress(progressPercent / 2);

        const transaction = yield* this.mapToTransaction(
          baseCurrency,
          row,
          rowMapping,
        );

        if (transaction == null) {
          // NOTE(port): Kotlin calls `failedRows.add(…)` on a PersistentList, which returns a new list that is
          // discarded — `failedRows` stays empty. Ported as-is.
          void [
            ...failedRows,
            CSVRow({
              index: index + 2, // + 1 because we skip Header and +1 because they don't start from zero
              content: row,
            }),
          ];
        }
        if (transaction != null) mappedTransactions.push(transaction);
      }
      const joinResult = rowMapping.joinTransactions(mappedTransactions);

      const transactions = joinResult.transactions;

      for (let index = 0; index < transactions.length; index++) {
        const transaction = transactions[index];
        const progressPercent = rowsCount > 0 ? index / transactions.length : 0.0;
        yield* onProgress(0.5 + progressPercent / 2);
        // with(transactionMapper) {
        const domain = Result.getOrNull(yield* this.transactionMapper.toDomain(toEntity(transaction)));
        if (domain != null) {
          yield* this.transactionRepository.save(domain);
        }
        // }
      }

      return ImportResult({
        rowsFound: rowsCount - joinResult.mergedCount,
        transactionsImported: transactions.length,
        accountsImported: this.accounts.length - initialAccountsCount,
        categoriesImported: this.categories.length - initialCategoriesCount,
        failedRows: failedRows,
      });
    });
  }

  private mapToTransaction(
    baseCurrency: string,
    row: readonly string[],
    rowMapping: RowMapping,
  ): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      const type = this.mapType(
        row,
        rowMapping,
      );
      if (type == null) return null;

      const toAccount =
        type === TransactionType.TRANSFER
          ? yield* this.mapAccount(
              baseCurrency,
              extract(row, rowMapping.toAccount), // accountNameString
              toIntOrNullOrNull(extract(row, rowMapping.toAccountColor)), // color
              extract(row, rowMapping.toAccountIcon), // icon
              toDoubleOrNullOrNull(extract(row, rowMapping.toAccountOrderNum)), // orderNum
              extract(row, rowMapping.toAccountCurrency), // currencyRawString
            )
          : null;

      const csvAmount =
        type !== TransactionType.TRANSFER
          ? this.mapAmount(extract(row, rowMapping.amount))
          : this.mapAmount(extract(row, rowMapping.transferAmount));
      if (csvAmount == null) return null;
      const amount = absoluteValue(csvAmount);

      if (amount <= 0) {
        // Cannot save transactions with zero amount
        return null;
      }

      const toAmount =
        type === TransactionType.TRANSFER ? this.mapAmount(extract(row, rowMapping.toAmount)) : null;

      const dateTime = this.mapDate(
        rowMapping,
        rowMapping.timeOnly != null
          ? // date and time are separated in csv, join them with space
            `${extract(row, rowMapping.date)} ${extract(row, rowMapping.timeOnly)}`
          : extract(row, rowMapping.date),
      );
      const dueDate = this.mapDate(
        rowMapping,
        extract(row, rowMapping.dueDate),
      );
      if (dateTime == null && dueDate == null) {
        // Cannot save transactions without any date
        return null;
      }

      const account = yield* this.mapAccount(
        baseCurrency,
        extract(row, rowMapping.account), // accountNameString
        toIntOrNullOrNull(extract(row, rowMapping.accountColor)), // color
        extract(row, rowMapping.accountIcon), // icon
        toDoubleOrNullOrNull(extract(row, rowMapping.accountOrderNum)), // orderNum
        extract(row, rowMapping.accountCurrency), // currencyRawString
      );
      if (account == null) return null;

      const category = yield* this.mapCategory(
        extract(row, rowMapping.category), // categoryNameString
        toIntOrNullOrNull(extract(row, rowMapping.categoryColor)), // color
        extract(row, rowMapping.categoryIcon), // icon
        toDoubleOrNullOrNull(extract(row, rowMapping.categoryOrderNum)), // orderNum
      );
      const title = extract(row, rowMapping.title);
      const description = extract(row, rowMapping.description);
      const id = this.mapId(extract(row, rowMapping.id));

      return rowMapping.transformTransaction(
        Transaction({
          id: id,
          type: type,
          amount: toBigDecimal(amount),
          accountId: account.id,
          toAccountId: toAccount?.id ?? null,
          toAmount: (toAmount != null ? toBigDecimal(toAmount) : null) ?? toBigDecimal(amount),
          dateTime: dateTime != null ? this.timeConverter.toUTC(dateTime) : null,
          dueDate: dueDate != null ? this.timeConverter.toUTC(dueDate) : null,
          categoryId: category?.id?.value ?? null,
          title: title,
          description: description,
        }),
        category,
        csvAmount,
      );
    });
  }

  private mapType(
    row: readonly string[],
    rowMapping: RowMapping,
  ): TransactionType | null {
    // Return Expense for intentionally set Type mapping to null
    // Example: Fortune City
    if (rowMapping.type == null) return TransactionType.EXPENSE;

    const type = extract(row, rowMapping.type);
    if (type == null) return null;
    // default is expense as some apps only declare transfers
    if (isBlank(type)) return TransactionType.EXPENSE;

    const normalizedType = toLowerCaseLocal(type);

    if (normalizedType.includes('income')) return TransactionType.INCOME;
    if (normalizedType.includes('expense')) return TransactionType.EXPENSE;
    if (normalizedType.includes('transfer')) return TransactionType.TRANSFER;
    // Default to Expense because Financisto messed up its CSV Export
    // and mixes it with another (ignored) column
    return rowMapping.defaultTypeToExpense ? TransactionType.EXPENSE : null;
  }

  private mapAmount(amount: string | null): number | null {
    if (amount == null || isBlank(amount)) return null;

    return toDoubleOrNull(
      amount
        .replaceAll(',', ''),
    );
  }

  private mapDate(
    rowMapping: RowMapping,
    dateString: string | null,
  ): LocalDateTime | null {
    if (dateString == null || isBlank(dateString)) return null;

    if (rowMapping.dateOnlyFormat != null) {
      try {
        return this.parseDateOnly(dateString, rowMapping.dateOnlyFormat);
      } catch (e) {
        console.error(e); // e.printStackTrace()
      }
    }

    if (rowMapping.dateTimeFormat != null) {
      try {
        return this.parseDateTime(dateString, rowMapping.dateTimeFormat);
      } catch (e) {
        console.error(e); // e.printStackTrace()
      }
    }

    const supportedPatterns = [
      'dd/MM/yyyy HH:mm',
      'dd/MM/yyyy HH:mm:ss',
      'yyyy-MM-dd HH:mm:ss',
      'yyyy-dd-MM HH:mm:ss',
      'yyyy/MM/dd HH:mm:ss',
      'MM/dd/yyyy HH:mm:ss',
      'dd/MM/yyyy h:mm a',

      // Fortune City Date variations with 24-h
      'd/M/yyyy HH:mm',
      'd/MM/yyyy HH:mm',
      'dd/M/yyyy HH:mm',
      'dd/MM/yyyy HH:mm',
      'M/d/yyyy HH:mm',
      'M/dd/yyyy HH:mm',
      'MM/d/yyyy HH:mm',
      'MM/dd/yyyy HH:mm',

      // Fortune City Date variations with 12-h (am/pm)
      'd/M/yyyy h:mm a',
      'd/MM/yyyy h:mm a',
      'dd/M/yyyy h:mm a',
      'dd/MM/yyyy h:mm a',
      'M/d/yyyy h:mm a',
      'M/dd/yyyy h:mm a',
      'MM/d/yyyy h:mm a',
      'MM/dd/yyyy h:mm a',

      // Fortune City Date with "-" variations with 24-h
      'd-M-yyyy HH:mm',
      'd-MM-yyyy HH:mm',
      'dd-M-yyyy HH:mm',
      'dd-MM-yyyy HH:mm',
      'M-d-yyyy HH:mm',
      'M-dd-yyyy HH:mm',
      'MM-d-yyyy HH:mm',
      'MM-dd-yyyy HH:mm',

      // Fortune City Date with "-" variations with 12-h (am/pm)
      'd-M-yyyy h:mm a',
      'd-MM-yyyy h:mm a',
      'dd-M-yyyy h:mm a',
      'dd-MM-yyyy h:mm a',
      'M-d-yyyy h:mm a',
      'M-dd-yyyy h:mm a',
      'MM-d-yyyy h:mm a',
      'MM-dd-yyyy h:mm a',

      // More Fortune City Date formats
      'dd-MM-yy H:mm',
      'dd-MM-yy HH:mm',
      'MM-dd-yy H:mm',
      'MM-dd-yy HH:mm',
    ];

    for (const pattern of supportedPatterns) {
      try {
        return this.parseDateTime(dateString, pattern);
      } catch {
        // ignore
      }
    }

    const supportedDateOnlyPatterns = [
      'MM/dd/yyyy',
      'yyyy-MM-dd',
      'yyyy/MM/dd',
      'dd/MM/yyyy',
    ];

    for (const pattern of supportedDateOnlyPatterns) {
      try {
        return this.parseDateOnly(dateString, pattern);
      } catch {
        // ignore
      }
    }

    // NOTE(port): `DateTimeFormatter.RFC_1123_DATE_TIME` has no js-joda equivalent and is omitted; the other
    // ISO formatters come straight from js-joda (`@ivy/java/time` only re-exports ISO_LOCAL_* / ISO_INSTANT).
    const isoFormats = [
      JodaDateTimeFormatter.ISO_DATE_TIME,
      JodaDateTimeFormatter.ISO_INSTANT,
      JodaDateTimeFormatter.ISO_LOCAL_DATE_TIME,
      JodaDateTimeFormatter.ISO_OFFSET_DATE_TIME,
      JodaDateTimeFormatter.ISO_ZONED_DATE_TIME,
    ];

    for (const format of isoFormats) {
      try {
        const parsedDate = LocalDateTime.parse(dateString, format);
        if (parsedDate != null) {
          return parsedDate;
        }
      } catch {
        // ignore
      }
    }

    Timber.e(`Import: Cannot parse ${dateString}`);
    // As a fallback set all transactions 1 year before now
    return timeNowUTC()
      .minusYears(1);
  }

  /** `private fun String.parseDateOnly(dateFormat: String): LocalDateTime` */
  private parseDateOnly(
    self: string,
    dateFormat: string,
  ): LocalDateTime {
    // NOTE(port): parsing goes through js-joda; text fields (e.g. `a` AM/PM) need its locale plugin and throw.
    return convertLocalToUTC(
      LocalDate.parse(
        self,
        DateTimeFormatter.ofPattern(dateFormat).toJoda(),
      ).atTime(12, 0),
    );
  }

  /** `private fun String.parseDateTime(dateTimeFormat: String): LocalDateTime` */
  private parseDateTime(
    self: string,
    dateTimeFormat: string,
  ): LocalDateTime {
    // NOTE(port): parsing goes through js-joda; text fields (e.g. `a` AM/PM) need its locale plugin and throw.
    return convertLocalToUTC(
      LocalDateTime.parse(
        self,
        DateTimeFormatter.ofPattern(dateTimeFormat).toJoda(),
      ),
    );
  }

  /** @Suppress("ReturnCount") */
  private mapAccount(
    baseCurrency: string,
    accountNameString: string | null,
    color: number | null,
    icon: string | null,
    orderNum: number | null,
    currencyRawString: string | null,
  ): Effect.Effect<LegacyAccount | null> {
    return Effect.gen({ self: this }, function* () {
      if (accountNameString == null || isBlank(accountNameString)) return null;

      const existingAccount =
        this.accounts.find((it) => toLowerCaseLocal(accountNameString) === toLowerCaseLocal(it.name)) ?? null;
      if (existingAccount != null) {
        return existingAccount;
      }

      // create new account
      let colorArgb: number;
      if (color != null) {
        colorArgb = color;
      } else {
        let c;
        if (toLowerCaseLocal(accountNameString).includes('cash')) {
          c = Green;
        } else if (toLowerCaseLocal(accountNameString).includes('revolut')) {
          c = IvyDark;
        } else {
          const index = this.newAccountColorIndex++;
          if (index >= 0 && index < IVY_COLOR_PICKER_COLORS_FREE.length) {
            c = IVY_COLOR_PICKER_COLORS_FREE[index];
          } else {
            this.newAccountColorIndex = 0;
            c = IVY_COLOR_PICKER_COLORS_FREE[0];
          }
        }
        colorArgb = c.toArgb();
      }

      const newAccount = LegacyAccount({
        name: accountNameString,
        currency: this.mapCurrency(
          baseCurrency,
          currencyRawString,
        ),
        color: colorArgb,
        icon: icon,
        orderNum: orderNum ?? nextOrderNum(yield* this.accountDao.findMaxOrderNum()),
      });
      const domainAccount = Result.getOrNull(yield* toDomainAccount(newAccount, this.currencyRepository));
      if (domainAccount == null) return null;
      yield* this.accountRepository.save(domainAccount);
      this.accounts = (yield* this.accountDao.findAll()).map((it) => toLegacyDomain(it));

      return newAccount;
    });
  }

  private mapCurrency(
    baseCurrency: string,
    currencyCode: string | null,
  ): string {
    try {
      if (currencyCode != null && isNotBlank(currencyCode)) {
        return IvyCurrency.fromCode(currencyCode)?.code ?? baseCurrency;
      } else {
        return baseCurrency;
      }
    } catch {
      return baseCurrency;
    }
  }

  private mapCategory(
    categoryNameString: string | null,
    color: number | null,
    icon: string | null,
    orderNum: number | null,
  ): Effect.Effect<Category | null> {
    return Effect.gen({ self: this }, function* () {
      if (categoryNameString == null || isBlank(categoryNameString)) return null;

      const existingCategory =
        this.categories.find((it) => toLowerCaseLocal(categoryNameString) === toLowerCaseLocal(it.name.value)) ?? null;
      if (existingCategory != null) {
        return existingCategory;
      }

      // create new category
      let colorArgb: number;
      if (color != null) {
        colorArgb = color;
      } else {
        let c;
        const index = this.newCategoryColorIndex++;
        if (index >= 0 && index < IVY_COLOR_PICKER_COLORS_FREE.length) {
          c = IVY_COLOR_PICKER_COLORS_FREE[index];
        } else {
          this.newCategoryColorIndex = 0;
          c = IVY_COLOR_PICKER_COLORS_FREE[0];
        }
        colorArgb = c.toArgb();
      }

      const newCategory: Category | null = Result.getOrNull(
        yield* Effect.result(
          Effect.gen({ self: this }, function* () {
            return Category({
              name: yield* Effect.fromResult(NotBlankTrimmedString.from(categoryNameString)),
              color: ColorInt(colorArgb),
              icon: icon != null ? Result.getOrNull(IconAsset.from(icon)) : null,
              orderNum: orderNum ?? nextOrderNum(yield* this.categoryRepository.findMaxOrderNum()),
              id: CategoryId(UUID.randomUUID()),
            });
          }),
        ),
      );

      if (newCategory != null) {
        yield* this.categoryRepository.save(newCategory);
        this.categories = yield* this.categoryRepository.findAll();
      }

      return newCategory;
    });
  }

  private mapId(idString: string | null): UUID {
    try {
      // NOTE(port): Kotlin discards this random UUID (no `return`), then `UUID.fromString(null)` throws -> catch.
      if (isBlank(idString)) UUID.randomUUID();

      return UUID.fromString(nn(idString));
    } catch {
      return UUID.randomUUID();
    }
  }
}

/** `private fun List<String>.extract(index: Int?): String?` (member of CSVImporter) */
function extract(self: readonly string[], index: number | null): string | null {
  return index != null ? (index >= 0 && index < self.length ? self[index] : null) : null;
}

/** `?.toIntOrNull()` */
function toIntOrNullOrNull(s: string | null): number | null {
  return s != null ? toIntOrNull(s) : null;
}

/** `?.toDoubleOrNull()` */
function toDoubleOrNullOrNull(s: string | null): number | null {
  return s != null ? toDoubleOrNull(s) : null;
}

/**
 * NOTE(port): replacement for opencsv `CSVReaderBuilder(StringReader(csv)).withSkipLines(n).build().readAll()`
 * with the default `CSVParser` (separator `,`, quote `"`, escape `\`, strictQuotes = false,
 * ignoreLeadingWhiteSpace = true, multi-line quoted fields joined with `\n`). Mirrors opencsv's quirks,
 * e.g. a `\` that doesn't escape a quote/backslash is dropped.
 */
function opencsvReadAll(csv: string, skipLines: number): string[][] {
  const SEPARATOR = ',';
  const QUOTE = '"';
  const ESCAPE = '\\';

  // BufferedReader.readLine semantics
  const lines = csv.split(/\r\n|\n|\r/);
  if (lines.length > 0 && lines[lines.length - 1] === '' && /(\r\n|\n|\r)$/.test(csv)) lines.pop();
  if (csv.length === 0) lines.length = 0;

  let lineIndex = Math.min(skipLines, lines.length);
  let pending: string | null = null;
  let inField = false;

  const isAllWhiteSpace = (s: string) => s.trim().length === 0 && s.length > 0;

  const parseLineMulti = (nextLine: string): string[] => {
    const tokensOnThisLine: string[] = [];
    let sb = '';
    let sbIsNull = false;
    let inQuotes = false;
    if (pending != null) {
      sb = pending;
      pending = null;
      inQuotes = true;
    }
    const inQuotesOrField = () => inQuotes || inField;
    for (let i = 0; i < nextLine.length; i++) {
      const c = nextLine.charAt(i);
      if (c === ESCAPE) {
        const next = nextLine.charAt(i + 1);
        if (inQuotesOrField() && nextLine.length > i + 1 && (next === QUOTE || next === ESCAPE)) {
          sb += next;
          i++;
        }
      } else if (c === QUOTE) {
        if (inQuotesOrField() && nextLine.length > i + 1 && nextLine.charAt(i + 1) === QUOTE) {
          sb += nextLine.charAt(i + 1);
          i++;
        } else {
          inQuotes = !inQuotes;
          // the tricky case of an embedded quote in the middle: a,bc"d"ef,g
          if (
            i > 2 && // not on the beginning of the line
            nextLine.charAt(i - 1) !== SEPARATOR && // not at the beginning of an escape sequence
            nextLine.length > i + 1 &&
            nextLine.charAt(i + 1) !== SEPARATOR // not at the end of an escape sequence
          ) {
            if (sb.length > 0 && isAllWhiteSpace(sb)) {
              sb = '';
            } else {
              sb += c;
            }
          }
        }
        inField = !inField;
      } else if (c === SEPARATOR && !inQuotes) {
        tokensOnThisLine.push(sb);
        sb = '';
        inField = false;
      } else {
        sb += c;
        inField = true;
      }
    }
    // line is done - check status
    if (inQuotes) {
      sb += '\n';
      pending = sb;
      sbIsNull = true;
    } else {
      inField = false;
    }
    if (!sbIsNull) tokensOnThisLine.push(sb);
    return tokensOnThisLine;
  };

  const rows: string[][] = [];
  while (lineIndex < lines.length) {
    let result: string[] | null = null;
    do {
      if (lineIndex >= lines.length) break;
      const r = parseLineMulti(lines[lineIndex++]);
      if (r.length > 0) result = result == null ? r : [...result, ...r];
    } while (pending != null);
    if (result != null) rows.push(result);
  }
  return rows;
}
