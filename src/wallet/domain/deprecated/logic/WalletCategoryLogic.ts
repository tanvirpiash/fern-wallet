import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { type Category, CategoryId } from '@ivy/data/model/Category';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import {
  type FromToTimeRange,
  filterOverdue,
  filterOverdueLegacy,
  filterUpcoming,
  filterUpcomingLegacy,
  from,
  overdueTo,
  to,
  upcomingFrom,
} from '@ivy/legacy/data/model/FromToTimeRange';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { LegacyTrnDateDividers } from '@ivy/legacy/domain/pure/transaction/TrnDateDividers';
import { ExchangeRatesLogic, sumInBaseCurrency } from './currency/ExchangeRatesLogic';

/** @deprecated Migrate to FP Style */
export class WalletCategoryLogic {
  static readonly Tag = Context.Service<WalletCategoryLogic>('com.ivy.wallet.domain.deprecated.logic.WalletCategoryLogic');
  static readonly layer: Layer.Layer<WalletCategoryLogic> = injectable(
    WalletCategoryLogic.Tag,
    () =>
      [
        AccountDao,
        SettingsDao,
        ExchangeRatesLogic,
        TransactionRepository,
        TransactionMapper,
        TimeProvider,
        TimeConverter,
      ] as const,
    (accountDao, settingsDao, exchangeRatesLogic, transactionRepository, transactionMapper, timeProvider, timeConverter) =>
      new WalletCategoryLogic(
        accountDao,
        settingsDao,
        exchangeRatesLogic,
        transactionRepository,
        transactionMapper,
        timeProvider,
        timeConverter,
      ),
  );

  constructor(
    private readonly accountDao: AccountDao,
    private readonly settingsDao: SettingsDao,
    private readonly exchangeRatesLogic: ExchangeRatesLogic,
    private readonly transactionRepository: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {}

  calculateCategoryBalance(
    category: Category,
    range: FromToTimeRange,
    accountFilterSet: ReadonlySet<UUID> = new Set(),
    transactions: readonly Transaction[] = [],
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const baseCurrency = (yield* this.settingsDao.findFirst()).currency;
      const accounts = (yield* this.accountDao.findAll()).map((it) => toLegacyDomain(it));

      const history = yield* this.historyByCategory(
        category,
        range,
        accountFilterSet,
        transactions,
      );
      let sum = 0;
      for (const it of history) {
        const amount = yield* this.exchangeRatesLogic.amountBaseCurrency(
          it,
          baseCurrency,
          accounts,
        );

        switch (it.type) {
          case TransactionType.INCOME:
            sum += amount;
            break;
          case TransactionType.EXPENSE:
            sum += -amount;
            break;
          case TransactionType.TRANSFER:
            sum += 0.0; // TODO: Transfer zero operation
            break;
        }
      }
      return sum;
    });
  }

  /**
   * Kotlin overloads, dispatched at runtime:
   *  - `calculateCategoryIncome(category, range, accountFilterSet = emptySet())`
   *  - `calculateCategoryIncome(incomeTransaction: List<Transaction>, accountFilterSet = emptySet())`
   */
  calculateCategoryIncome(
    category: Category,
    range: FromToTimeRange,
    accountFilterSet?: ReadonlySet<UUID>,
  ): Effect.Effect<number>;
  calculateCategoryIncome(
    incomeTransaction: readonly Transaction[],
    accountFilterSet?: ReadonlySet<UUID>,
  ): Effect.Effect<number>;
  calculateCategoryIncome(
    a: Category | readonly Transaction[],
    b?: FromToTimeRange | ReadonlySet<UUID>,
    c?: ReadonlySet<UUID>,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      if (isTransactionList(a)) {
        const incomeTransaction = a;
        const accountFilterSet = (b as ReadonlySet<UUID> | undefined) ?? new Set<UUID>();
        return yield* sumInBaseCurrency(
          incomeTransaction.filter(
            (it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId),
          ),
          this.exchangeRatesLogic,
          this.settingsDao,
          this.accountDao,
        );
      }
      const category = a;
      const range = b as FromToTimeRange;
      const accountFilterSet = c ?? new Set<UUID>();
      return yield* sumInBaseCurrency(
        (yield* this.transactionRepository.findAllByCategoryAndTypeAndBetween(
          category.id.value, // categoryId
          TransactionType.INCOME, // type
          from(range), // startDate
          to(range), // endDate
        ))
          .map((it) => toLegacy(it, this.transactionMapper))
          .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  /**
   * Kotlin overloads, dispatched at runtime:
   *  - `calculateCategoryExpenses(category, range, accountFilterSet = emptySet())`
   *  - `calculateCategoryExpenses(expenseTransactions: List<Transaction>, accountFilterSet = emptySet())`
   */
  calculateCategoryExpenses(
    category: Category,
    range: FromToTimeRange,
    accountFilterSet?: ReadonlySet<UUID>,
  ): Effect.Effect<number>;
  calculateCategoryExpenses(
    expenseTransactions: readonly Transaction[],
    accountFilterSet?: ReadonlySet<UUID>,
  ): Effect.Effect<number>;
  calculateCategoryExpenses(
    a: Category | readonly Transaction[],
    b?: FromToTimeRange | ReadonlySet<UUID>,
    c?: ReadonlySet<UUID>,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      if (isTransactionList(a)) {
        const expenseTransactions = a;
        const accountFilterSet = (b as ReadonlySet<UUID> | undefined) ?? new Set<UUID>();
        return yield* sumInBaseCurrency(
          expenseTransactions.filter(
            (it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId),
          ),
          this.exchangeRatesLogic,
          this.settingsDao,
          this.accountDao,
        );
      }
      const category = a;
      const range = b as FromToTimeRange;
      const accountFilterSet = c ?? new Set<UUID>();
      return yield* sumInBaseCurrency(
        (yield* this.transactionRepository.findAllByCategoryAndTypeAndBetween(
          category.id.value, // categoryId
          TransactionType.EXPENSE, // type
          from(range), // startDate
          to(range), // endDate
        ))
          .map((it) => toLegacy(it, this.transactionMapper))
          .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateUnspecifiedBalance(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return (yield* this.calculateUnspecifiedIncome(range)) - (yield* this.calculateUnspecifiedExpenses(range));
    });
  }

  calculateUnspecifiedIncome(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.transactionRepository.findAllUnspecifiedAndTypeAndBetween(
          TransactionType.INCOME, // type
          from(range), // startDate
          to(range), // endDate
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateUnspecifiedExpenses(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.transactionRepository.findAllUnspecifiedAndTypeAndBetween(
          TransactionType.EXPENSE, // type
          from(range), // startDate
          to(range), // endDate
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  historyByCategoryAccountWithDateDividers(
    category: Category,
    range: FromToTimeRange,
    accountFilterSet: ReadonlySet<UUID>,
    transactions: readonly Transaction[] = [],
  ): Effect.Effect<TransactionHistoryItem[]> {
    return Effect.gen({ self: this }, function* () {
      // with(LegacyTrnDateDividers) {
      return yield* LegacyTrnDateDividers.withDateDividers(
        (yield* this.historyByCategory(category, range, undefined, transactions))
          .filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
        this.timeConverter,
      );
      // }
    });
  }

  historyByCategory(
    category: Category,
    range: FromToTimeRange,
    accountFilterSet: ReadonlySet<UUID> = new Set(),
    transactions: readonly Transaction[] = [],
  ): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      const trans: readonly Transaction[] =
        transactions.length === 0
          ? (yield* this.transactionRepository.findAllByCategoryAndBetween(
              category.id.value, // categoryId
              from(range), // startDate
              to(range), // endDate
            )).map((it) => toLegacy(it, this.transactionMapper))
          : transactions;

      return trans.filter((it) => accountFilterSet.size === 0 || accountFilterSet.has(it.accountId));
    });
  }

  historyUnspecified(range: FromToTimeRange): Effect.Effect<TransactionHistoryItem[]> {
    return Effect.gen({ self: this }, function* () {
      // with(LegacyTrnDateDividers) {
      return yield* LegacyTrnDateDividers.withDateDividers(
        (yield* this.transactionRepository.findAllUnspecifiedAndBetween(
          from(range), // startDate
          to(range), // endDate
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
        this.timeConverter,
      );
      // }
    });
  }

  calculateUpcomingIncomeByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.upcomingByCategoryLegacy(category, range)).filter((it) => it.type === TransactionType.INCOME),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateUpcomingExpensesByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.upcomingByCategoryLegacy(category, range)).filter((it) => it.type === TransactionType.EXPENSE),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateUpcomingIncomeUnspecified(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.upcomingUnspecifiedLegacy(range)).filter((it) => it.type === TransactionType.INCOME),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateUpcomingExpensesUnspecified(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.upcomingUnspecifiedLegacy(range)).filter((it) => it.type === TransactionType.EXPENSE),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  /** @deprecated Uses legacy Transaction */
  upcomingByCategoryLegacy(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterUpcomingLegacy(
        (yield* this.transactionRepository.findAllDueToBetweenByCategory(
          upcomingFrom(range, this.timeProvider), // startDate
          to(range), // endDate
          CategoryId(category.id.value), // categoryId
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.timeProvider,
        this.timeConverter,
      );
    });
  }

  upcomingByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterUpcoming(
        yield* this.transactionRepository.findAllDueToBetweenByCategory(
          upcomingFrom(range, this.timeProvider), // startDate
          to(range), // endDate
          CategoryId(category.id.value), // categoryId
        ),
      );
    });
  }

  /** @deprecated Uses legacy Transaction */
  upcomingUnspecifiedLegacy(range: FromToTimeRange): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterUpcomingLegacy(
        (yield* this.transactionRepository.findAllDueToBetweenByCategoryUnspecified(
          upcomingFrom(range, this.timeProvider), // startDate
          to(range), // endDate
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.timeProvider,
        this.timeConverter,
      );
    });
  }

  upcomingUnspecified(
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterUpcoming(
        yield* this.transactionRepository.findAllDueToBetweenByCategoryUnspecified(
          upcomingFrom(range, this.timeProvider), // startDate
          to(range), // endDate
        ),
      );
    });
  }

  calculateOverdueIncomeByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.overdueByCategoryLegacy(category, range)).filter((it) => it.type === TransactionType.INCOME),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateOverdueExpensesByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.overdueByCategoryLegacy(category, range)).filter((it) => it.type === TransactionType.EXPENSE),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateOverdueIncomeUnspecified(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.overdueUnspecifiedLegacy(range)).filter((it) => it.type === TransactionType.INCOME),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  calculateOverdueExpensesUnspecified(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumInBaseCurrency(
        (yield* this.overdueUnspecifiedLegacy(range)).filter((it) => it.type === TransactionType.EXPENSE),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  /** @deprecated Uses legacy Transaction */
  overdueByCategoryLegacy(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterOverdueLegacy(
        (yield* this.transactionRepository.findAllDueToBetweenByCategory(
          from(range), // startDate
          overdueTo(range, this.timeProvider), // endDate
          CategoryId(category.id.value), // categoryId
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.timeProvider,
        this.timeConverter,
      );
    });
  }

  overdueByCategory(
    category: Category,
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterOverdue(
        yield* this.transactionRepository.findAllDueToBetweenByCategory(
          from(range), // startDate
          overdueTo(range, this.timeProvider), // endDate
          CategoryId(category.id.value), // categoryId
        ),
      );
    });
  }

  /** @deprecated Uses legacy Transaction */
  overdueUnspecifiedLegacy(range: FromToTimeRange): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterOverdueLegacy(
        (yield* this.transactionRepository.findAllDueToBetweenByCategoryUnspecified(
          from(range), // startDate
          overdueTo(range, this.timeProvider), // endDate
        )).map((it) => toLegacy(it, this.transactionMapper)),
        this.timeProvider,
        this.timeConverter,
      );
    });
  }

  overdueUnspecified(
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterOverdue(
        yield* this.transactionRepository.findAllDueToBetweenByCategoryUnspecified(
          from(range), // startDate
          overdueTo(range, this.timeProvider), // endDate
        ),
      );
    });
  }
}

function isTransactionList(a: Category | readonly Transaction[]): a is readonly Transaction[] {
  return Array.isArray(a);
}
