import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { abs, absoluteValue } from '@ivy/kotlin/math';
import { firstOrNull, sumOf, toImmutableList } from '@ivy/kotlin/collections';
import { toBigDecimal } from '@ivy/java/math';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { AccountId } from '@ivy/data/model/Account';
import type { Expense, Income, Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import type { Account as DomainAccount } from '@ivy/data/model/Account';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import {
  type FromToTimeRange,
  filterOverdue,
  filterUpcoming,
  from,
  overdueTo,
  to,
  upcomingFrom,
} from '@ivy/legacy/data/model/FromToTimeRange';
import { type Account, toDomainAccount } from '@ivy/legacy/datamodel/Account';
import { toDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { AccountDataAct } from '@ivy/wallet/domain/action/viewmodel/account/AccountDataAct';
import { ClosedTimeRange } from '@ivy/wallet/domain/pure/data/ClosedTimeRange';

/** @deprecated Migrate to FP Style */
export class WalletAccountLogic {
  static readonly Tag = Context.Service<WalletAccountLogic>('com.ivy.wallet.domain.deprecated.logic.WalletAccountLogic');
  static readonly layer: Layer.Layer<WalletAccountLogic> = injectable(
    WalletAccountLogic.Tag,
    () =>
      [TransactionRepository, TransactionMapper, AccountDataAct, SharedPrefs, CurrencyRepository, TimeProvider] as const,
    (transactionRepository, transactionMapper, accountDataAct, sharedPrefs, currencyRepository, timeProvider) =>
      new WalletAccountLogic(
        transactionRepository,
        transactionMapper,
        accountDataAct,
        sharedPrefs,
        currencyRepository,
        timeProvider,
      ),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly transactionMapper: TransactionMapper,
    private readonly accountDataAct: AccountDataAct,
    private readonly sharedPrefs: SharedPrefs,
    private readonly currencyRepository: CurrencyRepository,
    private readonly timeProvider: TimeProvider,
  ) {}

  adjustBalance(
    account: Account,
    actualBalance: number | null = null,
    newBalance: number,

    adjustTransactionTitle: string = 'Adjust balance',

    isFiat: boolean | null = null,
    trnIsSyncedFlag: boolean = false, // TODO: Remove this once Bank Integration trn sync is properly implemented
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const ab = actualBalance ?? (yield* this.calculateAccountBalance(account));
      const diff = ab - newBalance;

      const finalDiff = isFiat === true && abs(diff) < 0.009 ? 0.0 : diff;
      if (finalDiff < 0) {
        // add income
        const domain = yield* toDomain(
          Transaction({
            type: TransactionType.INCOME,
            title: adjustTransactionTitle,
            amount: toBigDecimal(absoluteValue(diff)),
            toAmount: toBigDecimal(absoluteValue(diff)),
            dateTime: this.timeProvider.utcNow(),
            accountId: account.id,
            isSynced: trnIsSyncedFlag,
          }),
          this.transactionMapper,
        );
        if (domain != null) {
          yield* this.transactionRepository.save(domain);
        }
      } else if (finalDiff > 0) {
        // add expense
        const domain = yield* toDomain(
          Transaction({
            type: TransactionType.EXPENSE,
            title: adjustTransactionTitle,
            amount: toBigDecimal(absoluteValue(diff)),
            toAmount: toBigDecimal(absoluteValue(diff)),
            dateTime: this.timeProvider.utcNow(),
            accountId: account.id,
            isSynced: trnIsSyncedFlag,
          }),
          this.transactionMapper,
        );
        if (domain != null) {
          yield* this.transactionRepository.save(domain);
        }
      }
    });
  }

  calculateAccountBalance(
    account: Account,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const accountList: readonly DomainAccount[] = Result.getOrElse(
        Result.map(yield* toDomainAccount(account, this.currencyRepository), (a) => [a]),
        () => [],
      );

      const includeTransfersInCalc =
        this.sharedPrefs.getBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, false);

      const accountsDataList = yield* this.accountDataAct.invoke(
        AccountDataAct.Input({
          accounts: toImmutableList(accountList),
          range: ClosedTimeRange.allTimeIvy(this.timeProvider),
          baseCurrency: (yield* this.currencyRepository.getBaseCurrency()).code,
          includeTransfersInCalc: includeTransfersInCalc,
        }),
      );

      return firstOrNull(accountsDataList)?.balance ?? 0.0;
    });
  }

  calculateUpcomingIncome(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return sumOf(
        (yield* this.upcoming(account, range)).filter((it): it is Income => it._tag === 'Income'),
        (it) => getValue(it).toDouble(),
      );
    });
  }

  calculateUpcomingExpenses(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return sumOf(
        (yield* this.upcoming(account, range)).filter((it): it is Expense => it._tag === 'Expense'),
        (it) => getValue(it).toDouble(),
      );
    });
  }

  calculateOverdueIncome(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return sumOf(
        (yield* this.overdue(account, range)).filter((it): it is Income => it._tag === 'Income'),
        (it) => getValue(it).toDouble(),
      );
    });
  }

  calculateOverdueExpenses(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      return sumOf(
        (yield* this.overdue(account, range)).filter((it): it is Expense => it._tag === 'Expense'),
        (it) => getValue(it).toDouble(),
      );
    });
  }

  upcoming(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterUpcoming(
        yield* this.transactionRepository.findAllDueToBetweenByAccount(
          upcomingFrom(range, this.timeProvider), // startDate
          to(range), // endDate
          AccountId(account.id), // accountId
        ),
      );
    });
  }

  overdue(
    account: Account,
    range: FromToTimeRange,
  ): Effect.Effect<DomainTransaction[]> {
    return Effect.gen({ self: this }, function* () {
      return filterOverdue(
        yield* this.transactionRepository.findAllDueToBetweenByAccount(
          from(range), // startDate
          overdueTo(range, this.timeProvider), // endDate
          AccountId(account.id), // accountId
        ),
      );
    });
  }
}
