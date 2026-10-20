import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type { Context as AndroidContext } from '@ivy/android/content/Context';
import { RoomDatabase } from '@ivy/android/room/Room';
import { AccountDao_Impl, type AccountDao } from './dao/read/AccountDao';
import { TransactionDao_Impl, type TransactionDao } from './dao/read/TransactionDao';
import { CategoryDao_Impl, type CategoryDao } from './dao/read/CategoryDao';
import { BudgetDao_Impl, type BudgetDao } from './dao/read/BudgetDao';
import { PlannedPaymentRuleDao_Impl, type PlannedPaymentRuleDao } from './dao/read/PlannedPaymentRuleDao';
import { SettingsDao_Impl, type SettingsDao } from './dao/read/SettingsDao';
import { UserDao_Impl, type UserDao } from './dao/read/UserDao';
import { ExchangeRatesDao_Impl, type ExchangeRatesDao } from './dao/read/ExchangeRatesDao';
import { LoanDao_Impl, type LoanDao } from './dao/read/LoanDao';
import { LoanRecordDao_Impl, type LoanRecordDao } from './dao/read/LoanRecordDao';
import { TagDao_Impl, type TagDao } from './dao/read/TagDao';
import { TagAssociationDao_Impl, type TagAssociationDao } from './dao/read/TagAssociationDao';
import { WriteAccountDao_Impl, type WriteAccountDao } from './dao/write/WriteAccountDao';
import { WriteTransactionDao_Impl, type WriteTransactionDao } from './dao/write/WriteTransactionDao';
import { WriteCategoryDao_Impl, type WriteCategoryDao } from './dao/write/WriteCategoryDao';
import { WriteBudgetDao_Impl, type WriteBudgetDao } from './dao/write/WriteBudgetDao';
import {
  WritePlannedPaymentRuleDao_Impl,
  type WritePlannedPaymentRuleDao,
} from './dao/write/WritePlannedPaymentRuleDao';
import { WriteSettingsDao_Impl, type WriteSettingsDao } from './dao/write/WriteSettingsDao';
import { WriteExchangeRatesDao_Impl, type WriteExchangeRatesDao } from './dao/write/WriteExchangeRatesDao';
import { WriteLoanDao_Impl, type WriteLoanDao } from './dao/write/WriteLoanDao';
import { WriteLoanRecordDao_Impl, type WriteLoanRecordDao } from './dao/write/WriteLoanRecordDao';
import { WriteTagDao_Impl, type WriteTagDao } from './dao/write/WriteTagDao';
import { WriteTagAssociationDao_Impl, type WriteTagAssociationDao } from './dao/write/WriteTagAssociationDao';
import { RoomDbModule } from '../di/RoomDbModule';

/**
 * @Database(entities = [AccountEntity, TransactionEntity, CategoryEntity, SettingsEntity, PlannedPaymentRuleEntity,
 *   UserEntity, ExchangeRateEntity, BudgetEntity, LoanEntity, LoanRecordEntity, TagEntity, TagAssociationEntity],
 *   autoMigrations = [AutoMigration(from = 121, to = 122, spec = IvyRoomDatabase.DeleteSEMigration::class)],
 *   version = 130, exportSchema = true)
 * @TypeConverters(RoomTypeConverters::class)  — conversions live in `@ivy/android/room/Room`
 * Migrations: `@ivy/core/db/migrations`.
 */
export class IvyRoomDatabase {
  static readonly Tag = Context.Service<IvyRoomDatabase>('com.ivy.data.db.IvyRoomDatabase');
  static readonly layer: Layer.Layer<IvyRoomDatabase> = Layer.suspend(() => RoomDbModule.provideIvyRoomDatabase);

  readonly accountDao: AccountDao;
  readonly transactionDao: TransactionDao;
  readonly categoryDao: CategoryDao;
  readonly budgetDao: BudgetDao;
  readonly plannedPaymentRuleDao: PlannedPaymentRuleDao;
  readonly settingsDao: SettingsDao;
  readonly userDao: UserDao;
  readonly exchangeRatesDao: ExchangeRatesDao;
  readonly loanDao: LoanDao;
  readonly loanRecordDao: LoanRecordDao;
  readonly tagDao: TagDao;
  readonly tagAssociationDao: TagAssociationDao;

  readonly writeAccountDao: WriteAccountDao;
  readonly writeTransactionDao: WriteTransactionDao;
  readonly writeCategoryDao: WriteCategoryDao;
  readonly writeBudgetDao: WriteBudgetDao;
  readonly writePlannedPaymentRuleDao: WritePlannedPaymentRuleDao;
  readonly writeSettingsDao: WriteSettingsDao;
  readonly writeExchangeRatesDao: WriteExchangeRatesDao;
  readonly writeLoanDao: WriteLoanDao;
  readonly writeLoanRecordDao: WriteLoanRecordDao;
  readonly writeTagDao: WriteTagDao;
  readonly writeTagAssociationDao: WriteTagAssociationDao;

  constructor(readonly room: RoomDatabase) {
    this.accountDao = new AccountDao_Impl(room);
    this.transactionDao = new TransactionDao_Impl(room);
    this.categoryDao = new CategoryDao_Impl(room);
    this.budgetDao = new BudgetDao_Impl(room);
    this.plannedPaymentRuleDao = new PlannedPaymentRuleDao_Impl(room);
    this.settingsDao = new SettingsDao_Impl(room);
    this.userDao = new UserDao_Impl(room);
    this.exchangeRatesDao = new ExchangeRatesDao_Impl(room);
    this.loanDao = new LoanDao_Impl(room);
    this.loanRecordDao = new LoanRecordDao_Impl(room);
    this.tagDao = new TagDao_Impl(room);
    this.tagAssociationDao = new TagAssociationDao_Impl(room);
    this.writeAccountDao = new WriteAccountDao_Impl(room);
    this.writeTransactionDao = new WriteTransactionDao_Impl(room);
    this.writeCategoryDao = new WriteCategoryDao_Impl(room);
    this.writeBudgetDao = new WriteBudgetDao_Impl(room);
    this.writePlannedPaymentRuleDao = new WritePlannedPaymentRuleDao_Impl(room);
    this.writeSettingsDao = new WriteSettingsDao_Impl(room);
    this.writeExchangeRatesDao = new WriteExchangeRatesDao_Impl(room);
    this.writeLoanDao = new WriteLoanDao_Impl(room);
    this.writeLoanRecordDao = new WriteLoanRecordDao_Impl(room);
    this.writeTagDao = new WriteTagDao_Impl(room);
    this.writeTagAssociationDao = new WriteTagAssociationDao_Impl(room);
  }

  static readonly DB_NAME = 'ivywallet.db';

  /** Opens the app database (`@ivy/core/db/database`: same file, schema and migrations as the Kotlin app). */
  static create(_applicationContext: AndroidContext): Effect.Effect<IvyRoomDatabase> {
    return RoomDatabase.open().pipe(Effect.map((room) => new IvyRoomDatabase(room)));
  }
}
