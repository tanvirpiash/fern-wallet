import { hiltModule, providesEffect, provides } from '@ivy/di/Hilt';
import { Context } from '@ivy/android/content/Context';
import { IvyRoomDatabase } from '../db/IvyRoomDatabase';
import { AccountDao } from '../db/dao/read/AccountDao';
import { TransactionDao } from '../db/dao/read/TransactionDao';
import { CategoryDao } from '../db/dao/read/CategoryDao';
import { BudgetDao } from '../db/dao/read/BudgetDao';
import { PlannedPaymentRuleDao } from '../db/dao/read/PlannedPaymentRuleDao';
import { SettingsDao } from '../db/dao/read/SettingsDao';
import { UserDao } from '../db/dao/read/UserDao';
import { ExchangeRatesDao } from '../db/dao/read/ExchangeRatesDao';
import { LoanDao } from '../db/dao/read/LoanDao';
import { LoanRecordDao } from '../db/dao/read/LoanRecordDao';
import { TagDao } from '../db/dao/read/TagDao';
import { TagAssociationDao } from '../db/dao/read/TagAssociationDao';
import { WriteAccountDao } from '../db/dao/write/WriteAccountDao';
import { WriteTransactionDao } from '../db/dao/write/WriteTransactionDao';
import { WriteCategoryDao } from '../db/dao/write/WriteCategoryDao';
import { WriteBudgetDao } from '../db/dao/write/WriteBudgetDao';
import { WritePlannedPaymentRuleDao } from '../db/dao/write/WritePlannedPaymentRuleDao';
import { WriteSettingsDao } from '../db/dao/write/WriteSettingsDao';
import { WriteExchangeRatesDao } from '../db/dao/write/WriteExchangeRatesDao';
import { WriteLoanDao } from '../db/dao/write/WriteLoanDao';
import { WriteLoanRecordDao } from '../db/dao/write/WriteLoanRecordDao';
import { WriteTagDao } from '../db/dao/write/WriteTagDao';
import { WriteTagAssociationDao } from '../db/dao/write/WriteTagAssociationDao';

/** @Module @InstallIn(SingletonComponent::class) */
export const RoomDbModule = hiltModule({
  /** @Provides @Singleton */
  provideIvyRoomDatabase: () =>
    providesEffect(
      IvyRoomDatabase,
      () => [Context] as const,
      (appContext) => IvyRoomDatabase.create(appContext),
    ),

  /** @Provides */
  provideAccountDao: () =>
    provides(
      AccountDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.accountDao,
    ),

  /** @Provides */
  provideTransactionDao: () =>
    provides(
      TransactionDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.transactionDao,
    ),

  /** @Provides */
  provideCategoryDao: () =>
    provides(
      CategoryDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.categoryDao,
    ),

  /** @Provides */
  provideBudgetDao: () =>
    provides(
      BudgetDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.budgetDao,
    ),

  /** @Provides */
  providePlannedPaymentRuleDao: () =>
    provides(
      PlannedPaymentRuleDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.plannedPaymentRuleDao,
    ),

  /** @Provides */
  provideSettingsDao: () =>
    provides(
      SettingsDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.settingsDao,
    ),

  /** @Provides */
  provideUserDao: () =>
    provides(
      UserDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.userDao,
    ),

  /** @Provides */
  provideExchangeRatesDao: () =>
    provides(
      ExchangeRatesDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.exchangeRatesDao,
    ),

  /** @Provides */
  provideLoanDao: () =>
    provides(
      LoanDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.loanDao,
    ),

  /** @Provides */
  provideLoanRecordDao: () =>
    provides(
      LoanRecordDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.loanRecordDao,
    ),

  /** @Provides */
  provideTagDao: () =>
    provides(
      TagDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.tagDao,
    ),

  /** @Provides */
  provideTagAssociationDao: () =>
    provides(
      TagAssociationDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.tagAssociationDao,
    ),

  /** @Provides */
  provideWriteAccountDao: () =>
    provides(
      WriteAccountDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeAccountDao,
    ),

  /** @Provides */
  provideWriteTransactionDao: () =>
    provides(
      WriteTransactionDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeTransactionDao,
    ),

  /** @Provides */
  provideWriteCategoryDao: () =>
    provides(
      WriteCategoryDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeCategoryDao,
    ),

  /** @Provides */
  provideWriteBudgetDao: () =>
    provides(
      WriteBudgetDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeBudgetDao,
    ),

  /** @Provides */
  provideWritePlannedPaymentRuleDao: () =>
    provides(
      WritePlannedPaymentRuleDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writePlannedPaymentRuleDao,
    ),

  /** @Provides */
  provideWriteSettingsDao: () =>
    provides(
      WriteSettingsDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeSettingsDao,
    ),

  /** @Provides */
  provideWriteExchangeRatesDao: () =>
    provides(
      WriteExchangeRatesDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeExchangeRatesDao,
    ),

  /** @Provides */
  provideWriteLoanDao: () =>
    provides(
      WriteLoanDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeLoanDao,
    ),

  /** @Provides */
  provideWriteLoanRecordDao: () =>
    provides(
      WriteLoanRecordDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeLoanRecordDao,
    ),

  /** @Provides */
  provideWriteTagDao: () =>
    provides(
      WriteTagDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeTagDao,
    ),

  /** @Provides */
  provideWriteTagAssociationDao: () =>
    provides(
      WriteTagAssociationDao,
      () => [IvyRoomDatabase] as const,
      (db) => db.writeTagAssociationDao,
    ),
});
