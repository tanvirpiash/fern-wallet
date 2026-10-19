import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { isBlank, isNotBlank } from '@ivy/kotlin/Kotlin';
import { drop, toImmutableList } from '@ivy/kotlin/collections';
import { absoluteValue } from '@ivy/kotlin/math';
import { UUID } from '@ivy/kotlin/UUID';
import { toBigDecimal } from '@ivy/java/math';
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
import type { ImportantFields, OptionalFields, TransferFields } from '@ivy/importdata/csv/CSVState';
import { Account, toDomainAccount } from '@ivy/legacy/datamodel/Account';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toEntity } from '@ivy/legacy/datamodel/TransactionExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';
import { Green, IvyDark } from '@ivy/wallet/ui/theme/IvyColors';
import type { CSVRow as CSVRowNew } from '@ivy/importdata/csv/CSVState';
import {
  extractValue,
  parseAccount,
  parseAccountCurrency,
  parseAmount,
  parseCategory,
  parseDate,
  parseTitle,
  parseToAccount,
  parseToAccountCurrency,
  parseTransactionType,
} from './ParseFields';

export class CSVImporterV2 {
  static readonly Tag = Context.Service<CSVImporterV2>('com.ivy.importdata.csv.domain.CSVImporterV2');
  static readonly layer: Layer.Layer<CSVImporterV2> = injectable(
    CSVImporterV2.Tag,
    () =>
      [
        SettingsDao,
        TransactionRepository,
        TransactionMapper,
        AccountDao,
        CategoryRepository,
        CurrencyRepository,
        AccountRepository,
        TimeConverter,
      ] as const,
    (
      settingsDao,
      transactionRepository,
      transactionMapper,
      accountDao,
      categoryRepository,
      currencyRepository,
      accountRepository,
      timeConverter,
    ) =>
      new CSVImporterV2(
        settingsDao,
        transactionRepository,
        transactionMapper,
        accountDao,
        categoryRepository,
        currencyRepository,
        accountRepository,
        timeConverter,
      ),
  );

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly transactionRepository: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly accountDao: AccountDao,
    private readonly categoryRepository: CategoryRepository,
    private readonly currencyRepository: CurrencyRepository,
    private readonly accountRepository: AccountRepository,
    private readonly timeConverter: TimeConverter,
  ) {}

  /** lateinit */
  accounts!: readonly Account[];
  /** lateinit */
  categories!: readonly Category[];

  private newCategoryColorIndex = 0;
  private newAccountColorIndex = 0;

  import(
    csv: readonly CSVRowNew[],
    importantFields: ImportantFields,
    transferFields: TransferFields,
    optionalFields: OptionalFields,
    onProgress: (progressPercent: number) => Effect.Effect<void>,
  ): Effect.Effect<ImportResult> {
    return Effect.gen({ self: this }, function* () {
      const rows = drop(csv, 1); // drop the header
      const rowsCount = rows.length;

      this.newCategoryColorIndex = 0;
      this.newAccountColorIndex = 0;

      this.accounts = (yield* this.accountDao.findAll()).map((it) => toLegacyDomain(it));
      const initialAccountsCount = this.accounts.length;

      this.categories = yield* this.categoryRepository.findAll();
      const initialCategoriesCount = this.categories.length;

      const baseCurrency = (yield* this.settingsDao.findFirst()).currency;

      const failedRows: CSVRow[] = [];

      // rows.mapIndexedNotNull { index, row -> … }
      const transactions: Transaction[] = [];
      for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        const progressPercent = rowsCount > 0 ? index / rowsCount : 0.0;
        yield* onProgress(progressPercent / 2);

        const transaction = yield* this.mapToTransaction(
          baseCurrency,
          row,
          importantFields,
          transferFields,
          optionalFields,
        );

        if (transaction == null) {
          failedRows.push(
            CSVRow({
              index: index + 2, // + 1 because we skip Header and +1 because they don't start from zero
              content: row.values,
            }),
          );
        }
        if (transaction != null) transactions.push(transaction);
      }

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
        rowsFound: rowsCount,
        transactionsImported: transactions.length,
        accountsImported: this.accounts.length - initialAccountsCount,
        categoriesImported: this.categories.length - initialCategoriesCount,
        failedRows: toImmutableList(failedRows),
      });
    });
  }

  private mapToTransaction(
    baseCurrency: string,
    row: CSVRowNew,
    importantFields: ImportantFields,
    transferFields: TransferFields,
    optionalFields: OptionalFields,
  ): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      const type = parseTransactionType(
        extractValue(row, importantFields.type), // value
        importantFields.type.metadata, // metadata
      );
      if (type == null) return null;

      const toAccount =
        type === TransactionType.TRANSFER
          ? yield* this.mapAccount(
              baseCurrency,
              parseToAccount(
                extractValue(row, transferFields.toAccount),
                transferFields.toAccount.metadata,
              ), // accountNameString
              null, // color
              null, // icon
              null, // orderNum
              parseToAccountCurrency(
                extractValue(row, transferFields.toAccountCurrency),
                transferFields.toAccountCurrency.metadata,
              ) ??
                parseAccountCurrency(
                  extractValue(row, importantFields.accountCurrency),
                  importantFields.accountCurrency.metadata,
                ), // currencyRawString
            )
          : null;

      const csvAmount =
        type !== TransactionType.TRANSFER
          ? parseAmount(
              extractValue(row, importantFields.amount),
              importantFields.amount.metadata,
            )
          : parseAmount(
              extractValue(row, transferFields.toAmount),
              transferFields.toAmount.metadata,
            );
      if (csvAmount == null) return null;
      const amount = absoluteValue(csvAmount);

      if (amount <= 0) {
        // Cannot save transactions with zero amount
        return null;
      }

      const toAmount =
        type === TransactionType.TRANSFER
          ? parseAmount(
              extractValue(row, transferFields.toAmount),
              transferFields.toAmount.metadata,
            )
          : null;

      const dateTime = parseDate(
        extractValue(row, importantFields.date),
        importantFields.date.metadata,
      );
      if (dateTime == null) return null;

      const account = yield* this.mapAccount(
        baseCurrency,
        parseAccount(
          extractValue(row, importantFields.account),
          importantFields.account.metadata,
        ), // accountNameString
        null, // color
        null, // icon
        null, // orderNum
        parseAccountCurrency(
          extractValue(row, importantFields.accountCurrency),
          importantFields.accountCurrency.metadata,
        ), // currencyRawString
      );
      if (account == null) return null;

      const category = yield* this.mapCategory(
        parseCategory(
          extractValue(row, optionalFields.category),
          optionalFields.category.metadata,
        ), // categoryNameString
        null, // color
        null, // icon
        null, // orderNum
      );
      const title = parseTitle(
        extractValue(row, optionalFields.title),
        optionalFields.title.metadata,
      );
      const description = parseTitle(
        extractValue(row, optionalFields.description),
        optionalFields.description.metadata,
      );

      return Transaction({
        id: UUID.randomUUID(),
        type: type,
        amount: toBigDecimal(amount),
        accountId: account.id,
        toAccountId: toAccount?.id ?? null,
        toAmount: (toAmount != null ? toBigDecimal(toAmount) : null) ?? toBigDecimal(amount),
        dateTime: this.timeConverter.toUTC(dateTime),
        dueDate: null,
        categoryId: category?.id?.value ?? null,
        title: title,
        description: description,
      });
    });
  }

  private mapAccount(
    baseCurrency: string,
    accountNameString: string | null,
    color: number | null,
    icon: string | null,
    orderNum: number | null,
    currencyRawString: string | null,
  ): Effect.Effect<Account | null> {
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
          // IVY_COLOR_PICKER_COLORS_FREE.getOrElse(newAccountColorIndex++) { … }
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

      const newAccount = Account({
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
        // IVY_COLOR_PICKER_COLORS_FREE.getOrElse(newCategoryColorIndex++) { … }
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
              id: CategoryId(UUID.randomUUID()),
              name: yield* Effect.fromResult(NotBlankTrimmedString.from(categoryNameString)),
              color: ColorInt(colorArgb),
              icon: icon != null ? Result.getOrNull(IconAsset.from(icon)) : null,
              orderNum: orderNum ?? nextOrderNum(yield* this.categoryRepository.findMaxOrderNum()),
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
}
