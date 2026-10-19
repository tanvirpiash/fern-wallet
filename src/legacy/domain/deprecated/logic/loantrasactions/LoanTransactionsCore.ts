import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { toBigDecimal } from '@ivy/java/math';
import type { Instant } from '@ivy/java/time';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { LoanDao } from '@ivy/data/db/dao/read/LoanDao';
import { LoanRecordDao } from '@ivy/data/db/dao/read/LoanRecordDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { WriteLoanDao } from '@ivy/data/db/dao/write/WriteLoanDao';
import { WriteLoanRecordDao } from '@ivy/data/db/dao/write/WriteLoanRecordDao';
import type { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import type { LoanEntity } from '@ivy/data/db/entity/LoanEntity';
import type { LoanRecordEntity } from '@ivy/data/db/entity/LoanRecordEntity';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { LoanType } from '@ivy/data/model/LoanType';
import { TransactionId } from '@ivy/data/model/Transaction';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { IVY_COLOR_PICKER_COLORS_FREE } from '@ivy/design/IvyColorPicker';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { type Loan, toEntity as loanToEntity } from '@ivy/legacy/datamodel/Loan';
import { type LoanRecord, toEntity as loanRecordToEntity } from '@ivy/legacy/datamodel/LoanRecord';
import { toDomain, toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { ExchangeRatesLogic } from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';

export class LoanTransactionsCore {
  static readonly Tag = Context.Service<LoanTransactionsCore>(
    'com.ivy.legacy.domain.deprecated.logic.loantrasactions.LoanTransactionsCore',
  );
  static readonly layer: Layer.Layer<LoanTransactionsCore> = injectable(
    LoanTransactionsCore.Tag,
    () =>
      [
        CategoryRepository,
        TransactionDao,
        IvyWalletCtx,
        LoanRecordDao,
        LoanDao,
        SettingsDao,
        AccountDao,
        ExchangeRatesLogic,
        TransactionRepository,
        TransactionMapper,
        WriteLoanRecordDao,
        WriteLoanDao,
        TimeProvider,
      ] as const,
    (
      categoryRepository,
      transactionDao,
      ivyContext,
      loanRecordDao,
      loanDao,
      settingsDao,
      accountsDao,
      exchangeRatesLogic,
      transactionRepo,
      transactionMapper,
      writeLoanRecordDao,
      writeLoanDao,
      timeProvider,
    ) =>
      new LoanTransactionsCore(
        categoryRepository,
        transactionDao,
        ivyContext,
        loanRecordDao,
        loanDao,
        settingsDao,
        accountsDao,
        exchangeRatesLogic,
        transactionRepo,
        transactionMapper,
        writeLoanRecordDao,
        writeLoanDao,
        timeProvider,
      ),
  );

  private baseCurrencyCode: string | null = null;

  static readonly DEFAULT_COLOR_INDEX = 4;

  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly transactionDao: TransactionDao,
    private readonly ivyContext: IvyWalletCtx,
    private readonly loanRecordDao: LoanRecordDao,
    private readonly loanDao: LoanDao,
    private readonly settingsDao: SettingsDao,
    private readonly accountsDao: AccountDao,
    private readonly exchangeRatesLogic: ExchangeRatesLogic,
    private readonly transactionRepo: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly writeLoanRecordDao: WriteLoanRecordDao,
    private readonly writeLoanDao: WriteLoanDao,
    private readonly timeProvider: TimeProvider,
  ) {
    // init { CoroutineScope(Dispatchers.IO).launch { baseCurrencyCode = baseCurrency() } }
    // NOTE(port): runs on Effect's default runtime (the app runtime may still be building this layer).
    Effect.runFork(
      Effect.gen({ self: this }, function* () {
        this.baseCurrencyCode = yield* this.baseCurrency();
      }),
    );
  }

  deleteAssociatedTransactions(
    loanId: UUID | null = null,
    loanRecordId: UUID | null = null,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (loanId == null && loanRecordId == null) {
        return;
      }

      // ioThread {
      const transactions: readonly (Transaction | null)[] =
        loanId != null
          ? (yield* this.transactionDao.findAllByLoanId(loanId)).map((it) => toLegacyDomain(it))
          : [yield* this.transactionDao.findLoanRecordTransaction(nn(loanRecordId))].map((it) =>
              it != null ? toLegacyDomain(it) : null,
            );

      for (const trans of transactions) {
        yield* this.deleteTransaction(trans);
      }
      // }
    });
  }

  findAccount(
    accounts: readonly Account[],
    accountId: UUID | null,
  ): Account | null {
    return accountId != null
      ? (accounts.find((acc) => acc.id === accountId) ?? null)
      : null;
  }

  baseCurrency(): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      return this.baseCurrencyCode ?? (yield* this.settingsDao.findFirst()).currency;
    });
  }

  updateAssociatedTransaction(
    createTransaction: boolean,
    loanRecordId: UUID | null = null,
    loanId: UUID,
    amount: number,
    loanType: LoanType,
    selectedAccountId: UUID | null,
    title: string | null = null,
    category: Category | null = null,
    time: Instant | null = null,
    isLoanRecord: boolean = false,
    transaction: Transaction | null = null,
    loanRecordType: LoanRecordType,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (isLoanRecord && loanRecordId == null) {
        return;
      }

      if (createTransaction && transaction != null) {
        yield* this.createMainTransaction(
          loanRecordId,
          amount,
          loanType,
          loanId,
          selectedAccountId,
          title ?? transaction.title,
          category?.id?.value ?? transaction.categoryId,
          time ?? transaction.dateTime ?? this.timeProvider.utcNow(),
          isLoanRecord,
          transaction,
          loanRecordType,
        );
      } else if (createTransaction && transaction == null) {
        yield* this.createMainTransaction(
          loanRecordId,
          amount,
          loanType,
          loanId,
          selectedAccountId,
          title,
          category?.id?.value ?? null,
          time ?? this.timeProvider.utcNow(),
          isLoanRecord,
          transaction,
          loanRecordType,
        );
      } else {
        yield* this.deleteTransaction(transaction);
      }
    });
  }

  private createMainTransaction(
    loanRecordId: UUID | null = null,
    amount: number,
    loanType: LoanType,
    loanId: UUID,
    selectedAccountId: UUID | null,
    title: string | null = null,
    categoryId: UUID | null = null,
    time: Instant = this.timeProvider.utcNow(),
    isLoanRecord: boolean = false,
    transaction: Transaction | null = null,
    loanRecordType: LoanRecordType,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (selectedAccountId == null) {
        return;
      }

      const transType =
        isLoanRecord && loanRecordType !== LoanRecordType.INCREASE
          ? loanType === LoanType.BORROW
            ? TransactionType.EXPENSE
            : TransactionType.INCOME
          : loanType === LoanType.BORROW
            ? TransactionType.INCOME
            : TransactionType.EXPENSE;

      const transCategoryId: UUID | null = yield* this.getCategoryId(categoryId);

      const modifiedTransaction: Transaction =
        transaction != null
          ? {
              ...transaction,
              loanId: loanId,
              loanRecordId: isLoanRecord ? loanRecordId : null,
              amount: toBigDecimal(amount),
              type: transType,
              accountId: selectedAccountId,
              title: title,
              categoryId: transCategoryId,
              dateTime: time,
            }
          : Transaction({
              accountId: selectedAccountId,
              type: transType,
              amount: toBigDecimal(amount),
              dateTime: time,
              categoryId: transCategoryId,
              title: title,
              loanId: loanId,
              loanRecordId: isLoanRecord ? loanRecordId : null,
            });

      // ioThread {
      const domain = yield* toDomain(modifiedTransaction, this.transactionMapper);
      if (domain != null) {
        yield* this.transactionRepo.save(domain);
      }
      // }
    });
  }

  private deleteTransaction(transaction: Transaction | null): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // ioThread {
      if (transaction != null) {
        yield* this.transactionRepo.deleteById(TransactionId(transaction.id));
      }
      // }
    });
  }

  private getCategoryId(existingCategoryId: UUID | null = null): Effect.Effect<UUID | null> {
    return Effect.gen({ self: this }, function* () {
      if (existingCategoryId != null) {
        return existingCategoryId;
      }

      const categoryList = yield* this.categoryRepository.findAll();

      let addCategoryToDb = false;

      let loanCategory: Category | null =
        categoryList.find((category) => category.name.value.toLowerCase().includes('loan')) ?? null;
      if (loanCategory == null) {
        if (this.ivyContext.isPremium || categoryList.length < 12) {
          addCategoryToDb = true;

          loanCategory = Category({
            name: NotBlankTrimmedString.unsafe('Loans'),
            color: ColorInt(IVY_COLOR_PICKER_COLORS_FREE[LoanTransactionsCore.DEFAULT_COLOR_INDEX].toArgb()),
            icon: IconAsset.unsafe('loan'),
            id: CategoryId(UUID.randomUUID()),
            orderNum: 0.0,
          });
        } else {
          loanCategory = null;
        }
      }

      if (addCategoryToDb) {
        // ioThread {
        if (loanCategory != null) {
          yield* this.categoryRepository.save(loanCategory);
        }
        // }
      }

      return loanCategory?.id?.value ?? null;
    });
  }

  computeConvertedAmount(
    oldLoanRecordAccountId: UUID | null,
    oldLonRecordConvertedAmount: number | null,
    oldLoanRecordAmount: number,
    newLoanRecordAccountID: UUID | null,
    newLoanRecordAmount: number,
    loanAccountId: UUID | null,
    accounts: readonly Account[],
    reCalculateLoanAmount: boolean = false,
  ): Effect.Effect<number | null> {
    return Effect.gen({ self: this }, function* () {
      // computationThread {
      const newLoanRecordCurrency =
        yield* this.fetchAssociatedCurrencyCode(newLoanRecordAccountID, accounts);

      const oldLoanRecordCurrency =
        yield* this.fetchAssociatedCurrencyCode(oldLoanRecordAccountId, accounts);

      const loanCurrency = yield* this.fetchAssociatedCurrencyCode(loanAccountId, accounts);

      const loanRecordCurrenciesChanged = oldLoanRecordCurrency !== newLoanRecordCurrency;

      let newConverted: number | null;
      if (newLoanRecordCurrency === loanCurrency) {
        newConverted = null;
      } else if (
        reCalculateLoanAmount ||
        loanRecordCurrenciesChanged ||
        oldLonRecordConvertedAmount == null
      ) {
        // ioThread {
        newConverted = yield* this.exchangeRatesLogic.convertAmount(
          yield* this.baseCurrency(),
          newLoanRecordAmount,
          newLoanRecordCurrency,
          loanCurrency,
        );
        // }
      } else if (oldLoanRecordAmount !== newLoanRecordAmount) {
        newConverted = newLoanRecordAmount * (oldLonRecordConvertedAmount / oldLoanRecordAmount);
      } else {
        newConverted = oldLonRecordConvertedAmount;
      }
      return newConverted;
      // }
    });
  }

  /** `private suspend fun UUID?.fetchAssociatedCurrencyCode(accountsList: List<Account>): String` */
  private fetchAssociatedCurrencyCode(self: UUID | null, accountsList: readonly Account[]): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      return this.findAccount(accountsList, self)?.currency ?? (yield* this.baseCurrency());
    });
  }

  fetchAccounts(): Effect.Effect<AccountEntity[]> {
    // ioThread {
    return this.accountsDao.findAll();
    // }
  }

  /** Kotlin overloads `saveLoanRecords(loanRecords: List<LoanRecord>)` / `saveLoanRecords(loanRecord: LoanRecord)`. */
  saveLoanRecords(loanRecords: readonly LoanRecord[]): Effect.Effect<void>;
  saveLoanRecords(loanRecord: LoanRecord): Effect.Effect<void>;
  saveLoanRecords(arg: readonly LoanRecord[] | LoanRecord): Effect.Effect<void> {
    // ioThread {
    if (isLoanRecordList(arg)) {
      return this.writeLoanRecordDao.saveMany(arg.map((it) => loanRecordToEntity(it)));
    }
    return this.writeLoanRecordDao.save(loanRecordToEntity(arg));
    // }
  }

  saveLoan(loan: Loan): Effect.Effect<void> {
    // ioThread {
    return this.writeLoanDao.save(loanToEntity(loan));
    // }
  }

  fetchLoanRecord(loanRecordId: UUID): Effect.Effect<LoanRecordEntity | null> {
    // ioThread {
    return this.loanRecordDao.findById(loanRecordId);
    // }
  }

  fetchAllLoanRecords(loanId: UUID): Effect.Effect<LoanRecordEntity[]> {
    // ioThread {
    return this.loanRecordDao.findAllByLoanId(loanId);
    // }
  }

  fetchLoan(loanId: UUID): Effect.Effect<LoanEntity | null> {
    // ioThread {
    return this.loanDao.findById(loanId);
    // }
  }

  fetchLoanRecordTransaction(loanRecordId: UUID | null): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      if (loanRecordId == null) return null;
      // ioThread {
      const entity = yield* this.transactionDao.findLoanRecordTransaction(loanRecordId);
      return entity != null ? toLegacyDomain(entity) : null;
      // }
    });
  }
}

function isLoanRecordList(arg: readonly LoanRecord[] | LoanRecord): arg is readonly LoanRecord[] {
  return Array.isArray(arg);
}
