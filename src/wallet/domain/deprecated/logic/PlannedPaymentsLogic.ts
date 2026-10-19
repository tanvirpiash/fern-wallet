import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { PlannedPaymentRuleDao } from '@ivy/data/db/dao/read/PlannedPaymentRuleDao';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { WritePlannedPaymentRuleDao } from '@ivy/data/db/dao/write/WritePlannedPaymentRuleDao';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { type Transaction as DomainTransaction, TransactionId } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { settleNow } from '@ivy/data/temp/migration/TempMigrationUtils';
import { type FromToTimeRange, from, to } from '@ivy/legacy/data/model/FromToTimeRange';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import { toLegacyDomain as plannedPaymentRuleToLegacyDomain } from '@ivy/legacy/datamodel/temp/PlannedPaymentRuleExt';
import { toDomain, toLegacyDomain as transactionToLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { ExchangeRatesLogic, sumByDoublePlannedInBaseCurrency } from './currency/ExchangeRatesLogic';

/** @deprecated Migrate to FP Style */
export class PlannedPaymentsLogic {
  static readonly Tag = Context.Service<PlannedPaymentsLogic>('com.ivy.wallet.domain.deprecated.logic.PlannedPaymentsLogic');
  static readonly layer: Layer.Layer<PlannedPaymentsLogic> = injectable(
    PlannedPaymentsLogic.Tag,
    () =>
      [
        PlannedPaymentRuleDao,
        TransactionDao,
        SettingsDao,
        ExchangeRatesLogic,
        AccountDao,
        TransactionMapper,
        WritePlannedPaymentRuleDao,
        TransactionRepository,
        TimeProvider,
      ] as const,
    (
      plannedPaymentRuleDao,
      transactionDao,
      settingsDao,
      exchangeRatesLogic,
      accountDao,
      transactionMapper,
      plannedPaymentRuleWriter,
      transactionRepository,
      timeProvider,
    ) =>
      new PlannedPaymentsLogic(
        plannedPaymentRuleDao,
        transactionDao,
        settingsDao,
        exchangeRatesLogic,
        accountDao,
        transactionMapper,
        plannedPaymentRuleWriter,
        transactionRepository,
        timeProvider,
      ),
  );

  constructor(
    private readonly plannedPaymentRuleDao: PlannedPaymentRuleDao,
    private readonly transactionDao: TransactionDao,
    private readonly settingsDao: SettingsDao,
    private readonly exchangeRatesLogic: ExchangeRatesLogic,
    private readonly accountDao: AccountDao,
    private readonly transactionMapper: TransactionMapper,
    private readonly plannedPaymentRuleWriter: WritePlannedPaymentRuleDao,
    private readonly transactionRepository: TransactionRepository,
    private readonly timeProvider: TimeProvider,
  ) {}

  private static readonly AVG_DAYS_IN_MONTH = 30.436875;

  plannedPaymentsAmountFor(range: FromToTimeRange): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const baseCurrency = (yield* this.settingsDao.findFirst()).currency;
      const accounts = yield* this.accountDao.findAll();

      const dueTrns = yield* this.transactionDao.findAllDueToBetween(
        from(range),
        to(range),
      );
      let sum = 0;
      for (const it of dueTrns) {
        const amount = yield* this.exchangeRatesLogic.amountBaseCurrency(
          transactionToLegacyDomain(it),
          baseCurrency,
          accounts.map((it) => accountToLegacyDomain(it)),
        );

        switch (it.type) {
          case TransactionType.INCOME:
            sum += amount;
            break;
          case TransactionType.EXPENSE:
            sum += -amount;
            break;
          case TransactionType.TRANSFER:
            sum += 0.0;
            break;
        }
      }
      return sum;
    });
  }

  oneTime(): Effect.Effect<PlannedPaymentRule[]> {
    return Effect.gen({ self: this }, function* () {
      return (yield* this.plannedPaymentRuleDao.findAllByOneTime(true)).map((it) => plannedPaymentRuleToLegacyDomain(it));
    });
  }

  oneTimeIncome(): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumByDoublePlannedInBaseCurrency(
        (yield* this.oneTime()).filter((it) => it.type === TransactionType.INCOME),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  oneTimeExpenses(): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* sumByDoublePlannedInBaseCurrency(
        (yield* this.oneTime()).filter((it) => it.type === TransactionType.EXPENSE),
        this.exchangeRatesLogic,
        this.settingsDao,
        this.accountDao,
      );
    });
  }

  recurring(): Effect.Effect<PlannedPaymentRule[]> {
    return Effect.gen({ self: this }, function* () {
      return (yield* this.plannedPaymentRuleDao.findAllByOneTime(false)).map((it) => plannedPaymentRuleToLegacyDomain(it));
    });
  }

  recurringIncome(): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* this.sumByDoubleRecurringForMonthInBaseCurrency(
        (yield* this.recurring()).filter((it) => it.type === TransactionType.INCOME),
      );
    });
  }

  recurringExpenses(): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return yield* this.sumByDoubleRecurringForMonthInBaseCurrency(
        (yield* this.recurring()).filter((it) => it.type === TransactionType.EXPENSE),
      );
    });
  }

  /** `private suspend fun Iterable<PlannedPaymentRule>.sumByDoubleRecurringForMonthInBaseCurrency(): Double` */
  private sumByDoubleRecurringForMonthInBaseCurrency(self: Iterable<PlannedPaymentRule>): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const accounts = yield* this.accountDao.findAll();
      const baseCurrency = (yield* this.settingsDao.findFirst()).currency;

      let sum = 0;
      for (const it of self) {
        sum += yield* this.amountForMonthInBaseCurrency(
          it,
          baseCurrency,
          accounts.map((it) => accountToLegacyDomain(it)),
        );
      }
      return sum;
    });
  }

  private amountForMonthInBaseCurrency(
    plannedPayment: PlannedPaymentRule,
    baseCurrency: string,
    accounts: readonly Account[],
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const amountBaseCurrency = yield* this.exchangeRatesLogic.amountBaseCurrency(
        plannedPayment,
        baseCurrency,
        accounts,
      );

      if (plannedPayment.oneTime) {
        return amountBaseCurrency;
      }

      const intervalN = plannedPayment.intervalN;
      if (intervalN == null) return amountBaseCurrency;
      if (intervalN <= 0) {
        return amountBaseCurrency;
      }

      switch (plannedPayment.intervalType) {
        case IntervalType.DAY: {
          const monthDiff = 1 / PlannedPaymentsLogic.AVG_DAYS_IN_MONTH; // 0.03%

          return amountBaseCurrency / monthDiff / intervalN;
        }

        case IntervalType.WEEK: {
          const monthDiff = 7 / PlannedPaymentsLogic.AVG_DAYS_IN_MONTH; // 0.22%

          return amountBaseCurrency / monthDiff / intervalN;
        }

        case IntervalType.MONTH: {
          return amountBaseCurrency / intervalN;
        }

        case IntervalType.YEAR: {
          return amountBaseCurrency / (12 * intervalN);
        }

        case null:
          return amountBaseCurrency;
      }
      return amountBaseCurrency;
    });
  }

  /**
   * @deprecated Uses legacy Transaction
   *
   * Kotlin overloads `payOrGetLegacy(transaction: Transaction, …)` / `payOrGetLegacy(transactions: List<Transaction>, …)`.
   */
  payOrGetLegacy(
    transaction: Transaction,
    syncTransaction: boolean | undefined,
    skipTransaction: boolean | undefined,
    onUpdateUI: (paidTransaction: Transaction) => Effect.Effect<void>,
  ): Effect.Effect<void>;
  payOrGetLegacy(
    transactions: readonly Transaction[],
    syncTransaction: boolean | undefined,
    skipTransaction: boolean | undefined,
    onUpdateUI: (paidTransactions: readonly Transaction[]) => Effect.Effect<void>,
  ): Effect.Effect<void>;
  payOrGetLegacy(
    arg: Transaction | readonly Transaction[],
    syncTransaction: boolean = true,
    skipTransaction: boolean = false,
    onUpdateUI: ((paidTransaction: Transaction) => Effect.Effect<void>) | ((paidTransactions: readonly Transaction[]) => Effect.Effect<void>),
  ): Effect.Effect<void> {
    void syncTransaction;
    if (isList(arg)) {
      return this.payOrGetLegacyList(
        arg,
        skipTransaction,
        onUpdateUI as (paidTransactions: readonly Transaction[]) => Effect.Effect<void>,
      );
    }
    const transaction = arg;
    const onUpdateUISingle = onUpdateUI as (paidTransaction: Transaction) => Effect.Effect<void>;
    return Effect.gen({ self: this }, function* () {
      if (transaction.dueDate == null || transaction.dateTime != null) return;

      const paidTransaction: Transaction = {
        ...transaction,
        paidFor: transaction.dueDate,
        dueDate: null,
        dateTime: this.timeProvider.utcNow(),
        isSynced: false,
      };

      // ioThread {
      const plannedPaymentRule =
        paidTransaction.recurringRuleId != null
          ? yield* this.plannedPaymentRuleDao.findById(paidTransaction.recurringRuleId)
          : null;
      // }

      // ioThread {
      if (skipTransaction) {
        yield* this.transactionRepository.deleteById(TransactionId(paidTransaction.id));
      } else {
        const domain = yield* toDomain(paidTransaction, this.transactionMapper);
        if (domain != null) {
          yield* this.transactionRepository.save(domain);
        }
      }

      if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
        // delete paid oneTime planned payment rules
        yield* this.plannedPaymentRuleWriter.deleteById(plannedPaymentRule.id);
      }
      // }

      yield* onUpdateUISingle(paidTransaction);
    });
  }

  /** Kotlin overloads `payOrGet(transaction: Transaction, …)` / `payOrGet(transactions: List<Transaction>, …)`. */
  payOrGet(
    transaction: DomainTransaction,
    syncTransaction: boolean | undefined,
    skipTransaction: boolean | undefined,
    onUpdateUI: (paidTransaction: DomainTransaction) => Effect.Effect<void>,
  ): Effect.Effect<void>;
  payOrGet(
    transactions: readonly DomainTransaction[],
    syncTransaction: boolean | undefined,
    skipTransaction: boolean | undefined,
    onUpdateUI: (paidTransactions: readonly DomainTransaction[]) => Effect.Effect<void>,
  ): Effect.Effect<void>;
  payOrGet(
    arg: DomainTransaction | readonly DomainTransaction[],
    syncTransaction: boolean = true,
    skipTransaction: boolean = false,
    onUpdateUI:
      | ((paidTransaction: DomainTransaction) => Effect.Effect<void>)
      | ((paidTransactions: readonly DomainTransaction[]) => Effect.Effect<void>),
  ): Effect.Effect<void> {
    void syncTransaction;
    if (isList(arg)) {
      return this.payOrGetList(
        arg,
        skipTransaction,
        onUpdateUI as (paidTransactions: readonly DomainTransaction[]) => Effect.Effect<void>,
      );
    }
    const transaction = arg;
    const onUpdateUISingle = onUpdateUI as (paidTransaction: DomainTransaction) => Effect.Effect<void>;
    return Effect.gen({ self: this }, function* () {
      if (transaction.settled) return;

      const paidTransaction = settleNow(transaction);

      // ioThread {
      const plannedPaymentRule =
        paidTransaction.metadata.recurringRuleId != null
          ? yield* this.plannedPaymentRuleDao.findById(paidTransaction.metadata.recurringRuleId)
          : null;
      // }

      // ioThread {
      if (skipTransaction) {
        yield* this.transactionRepository.deleteById(paidTransaction.id);
      } else {
        yield* this.transactionRepository.save(paidTransaction);
      }

      if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
        // delete paid oneTime planned payment rules
        yield* this.plannedPaymentRuleWriter.deleteById(plannedPaymentRule.id);
      }
      // }

      yield* onUpdateUISingle(paidTransaction);
    });
  }

  /** `suspend fun payOrGet(transactions: List<com.ivy.data.model.Transaction>, …)` */
  private payOrGetList(
    transactions: readonly DomainTransaction[],
    skipTransaction: boolean,
    onUpdateUI: (paidTransactions: readonly DomainTransaction[]) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // NOTE(port): Kotlin keeps the already-settled transactions here (`filter { it.settled }`); ported as-is.
      const paidTransactions: readonly DomainTransaction[] =
        transactions.filter((it) => it.settled);

      if (paidTransactions.length === 0) return;

      // NOTE(port): the result of this `map` is discarded in Kotlin too; ported as-is.
      paidTransactions.map((it) =>
        settleNow(it),
      );

      // ioThread {
      const plannedPaymentRules = [];
      for (const transaction of paidTransactions) {
        plannedPaymentRules.push(
          transaction.metadata.recurringRuleId != null
            ? yield* this.plannedPaymentRuleDao.findById(transaction.metadata.recurringRuleId)
            : null,
        );
      }
      // }

      // ioThread {
      if (skipTransaction) {
        for (const paidTransaction of paidTransactions) {
          yield* this.transactionRepository.deleteById(paidTransaction.id);
        }
      } else {
        for (const paidTransaction of paidTransactions) {
          yield* this.transactionRepository.save(paidTransaction);
        }
      }

      for (const plannedPaymentRule of plannedPaymentRules) {
        if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
          // delete paid oneTime planned payment rules
          yield* this.plannedPaymentRuleWriter.deleteById(plannedPaymentRule.id);
        }
      }
      // }

      yield* onUpdateUI(paidTransactions);
    });
  }

  /**
   * @deprecated Uses legacy Transaction
   * `suspend fun payOrGetLegacy(transactions: List<Transaction>, …)`
   */
  private payOrGetLegacyList(
    transactions: readonly Transaction[],
    skipTransaction: boolean,
    onUpdateUI: (paidTransactions: readonly Transaction[]) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const paidTransactions =
        transactions.filter((it) => !(it.dueDate == null || it.dateTime != null));

      if (paidTransactions.length === 0) return;

      // NOTE(port): the result of this `map` is discarded in Kotlin too; ported as-is.
      paidTransactions.map((it): Transaction => ({
        ...it,
        dueDate: null,
        dateTime: this.timeProvider.utcNow(),
        isSynced: false,
      }));

      // ioThread {
      const plannedPaymentRules = [];
      for (const transaction of paidTransactions) {
        plannedPaymentRules.push(
          transaction.recurringRuleId != null
            ? yield* this.plannedPaymentRuleDao.findById(transaction.recurringRuleId)
            : null,
        );
      }
      // }

      // ioThread {
      if (skipTransaction) {
        for (const paidTransaction of paidTransactions) {
          yield* this.transactionRepository.deleteById(TransactionId(paidTransaction.id));
        }
      } else {
        for (const paidTransaction of paidTransactions) {
          const domain = yield* toDomain(paidTransaction, this.transactionMapper);
          if (domain != null) {
            yield* this.transactionRepository.save(domain);
          }
        }
      }

      for (const plannedPaymentRule of plannedPaymentRules) {
        if (plannedPaymentRule != null && plannedPaymentRule.oneTime) {
          // delete paid oneTime planned payment rules
          yield* this.plannedPaymentRuleWriter.deleteById(plannedPaymentRule.id);
        }
      }
      // }

      yield* onUpdateUI(paidTransactions);
    });
  }
}

function isList<T>(arg: T | readonly T[]): arg is readonly T[] {
  return Array.isArray(arg);
}
