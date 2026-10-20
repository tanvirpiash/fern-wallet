import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { router } from 'expo-router';
import type { DataStore } from '@ivy/androidx/datastore/preferences';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { DataObserver, DataWriteEvent } from '@ivy/data/DataObserver';
import { IvyDataStore } from '@ivy/data/datastore/Datastore';
import { UserDao } from '@ivy/data/db/dao/read/UserDao';
import { WriteBudgetDao } from '@ivy/data/db/dao/write/WriteBudgetDao';
import { WriteLoanDao } from '@ivy/data/db/dao/write/WriteLoanDao';
import { WriteLoanRecordDao } from '@ivy/data/db/dao/write/WriteLoanRecordDao';
import { WritePlannedPaymentRuleDao } from '@ivy/data/db/dao/write/WritePlannedPaymentRuleDao';
import { WriteSettingsDao } from '@ivy/data/db/dao/write/WriteSettingsDao';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { injectable } from '@ivy/di/Hilt';
import { ioThread } from '@ivy/legacy/utils/MVVMExt';
import { Routes } from '@ivy/navigation/Screens';

/**
 * @deprecated Migrate to an UseCase in the domain layer.
 *
 * NOTE(port): `DataStore<Preferences>` is injected through the `IvyDataStore` injectable
 * (`typealias IvyDataStore = DataStore<Preferences>`, provided by `DatastoreModule.provideDatastore`).
 *
 * NOTE(port): Expo Router (user decision 2026-10-19): the Kotlin `navigation: Navigation` dependency is gone;
 * navigation goes through `router`.
 */
export class LogoutLogic {
  static readonly Tag = EffectContext.Service<LogoutLogic>('com.ivy.legacy.LogoutLogic');
  static readonly layer: Layer.Layer<LogoutLogic> = injectable(
    LogoutLogic.Tag,
    () =>
      [
        SharedPrefs,
        DataObserver,
        IvyDataStore,
        AccountRepository,
        TransactionRepository,
        CategoryRepository,
        TagRepository,
        UserDao,
        WriteSettingsDao,
        WritePlannedPaymentRuleDao,
        WriteBudgetDao,
        WriteLoanDao,
        WriteLoanRecordDao,
        ExchangeRatesRepository,
      ] as const,
    (
      sharedPrefs,
      dataObserver,
      dataStore,
      accountRepository,
      transactionRepository,
      categoryRepository,
      tagRepository,
      userDao,
      writeSettingsDao,
      writePlannedPaymentRuleDao,
      writeBudgetDao,
      writeLoanDao,
      writeLoanRecordDao,
      exchangeRatesRepository,
    ) =>
      new LogoutLogic(
        sharedPrefs,
        dataObserver,
        dataStore,
        accountRepository,
        transactionRepository,
        categoryRepository,
        tagRepository,
        userDao,
        writeSettingsDao,
        writePlannedPaymentRuleDao,
        writeBudgetDao,
        writeLoanDao,
        writeLoanRecordDao,
        exchangeRatesRepository,
      ),
  );

  constructor(
    private readonly sharedPrefs: SharedPrefs,
    private readonly dataObserver: DataObserver,
    private readonly dataStore: DataStore,
    private readonly accountRepository: AccountRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly tagRepository: TagRepository,
    private readonly userDao: UserDao,
    private readonly writeSettingsDao: WriteSettingsDao,
    private readonly writePlannedPaymentRuleDao: WritePlannedPaymentRuleDao,
    private readonly writeBudgetDao: WriteBudgetDao,
    private readonly writeLoanDao: WriteLoanDao,
    private readonly writeLoanRecordDao: WriteLoanRecordDao,
    private readonly exchangeRatesRepository: ExchangeRatesRepository,
  ) {}

  logout(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* ioThread(() =>
        Effect.gen({ self: this }, function* () {
          yield* this.deleteAllData();
          yield* this.dataStore.edit((it) => {
            it.clear();
          });
          this.sharedPrefs.removeAll();
        }),
      );

      yield* this.dataObserver.post(DataWriteEvent.AllDataChange);
      // NOTE(port): Kotlin `resetTo(Onboarding)`: clearing the flags above sends the root layout's guards back to the
      // start (`useAppGate`).
    });
  }

  private deleteAllData(): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.accountRepository.deleteAll();
      yield* this.transactionRepository.deleteAll();
      yield* this.categoryRepository.deleteAll();
      yield* this.tagRepository.deleteAll();
      yield* this.writeSettingsDao.deleteAll();
      yield* this.writePlannedPaymentRuleDao.deleteAll();
      yield* this.userDao.deleteAll();
      yield* this.writeBudgetDao.deleteAll();
      yield* this.writeLoanDao.deleteAll();
      yield* this.writeLoanRecordDao.deleteAll();
      yield* this.exchangeRatesRepository.deleteAll();
    });
  }

  cloudLogout(): Effect.Effect<void> {
    return Effect.sync(() => {
      router.push(Routes.main);
    });
  }
}
