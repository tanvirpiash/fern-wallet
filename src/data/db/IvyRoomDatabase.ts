import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Layer from 'effect/Layer';
import type { Context as AndroidContext } from '@ivy/android/content/Context';
import { RoomDatabase, type Migration } from '@ivy/android/room/Room';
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
import { Migration105to106_TrnRecurringRules } from '@ivy/domain/db/migration/Migration105to106_TrnRecurringRules';
import { Migration106to107_Wishlist } from '@ivy/domain/db/migration/Migration106to107_Wishlist';
import { Migration107to108_Sync } from '@ivy/domain/db/migration/Migration107to108_Sync';
import { Migration108to109_Users } from '@ivy/domain/db/migration/Migration108to109_Users';
import { Migration109to110_PlannedPayments } from '@ivy/domain/db/migration/Migration109to110_PlannedPayments';
import { Migration110to111_PlannedPaymentRule } from '@ivy/domain/db/migration/Migration110to111_PlannedPaymentRule';
import { Migration111to112_User_testUser } from '@ivy/domain/db/migration/Migration111to112_User_testUser';
import { Migration112to113_ExchangeRates } from '@ivy/domain/db/migration/Migration112to113_ExchangeRates';
import { Migration113to114_Multi_Currency } from '@ivy/domain/db/migration/Migration113to114_Multi_Currency';
import { Migration114to115_Category_Account_Icons } from '@ivy/domain/db/migration/Migration114to115_Category_Account_Icons';
import { Migration115to116_Account_Include_In_Balance } from '@ivy/domain/db/migration/Migration115to116_Account_Include_In_Balance';
import { Migration116to117_SalteEdgeIntgration } from '@ivy/domain/db/migration/Migration116to117_SalteEdgeIntgration';
import { Migration117to118_Budgets } from '@ivy/domain/db/migration/Migration117to118_Budgets';
import { Migration118to119_Loans } from '@ivy/domain/db/migration/Migration118to119_Loans';
import { Migration119to120_LoanTransactions } from '@ivy/domain/db/migration/Migration119to120_LoanTransactions';
import { Migration120to121_DropWishlistItem } from '@ivy/domain/db/migration/Migration120to121_DropWishlistItem';
import { Migration122to123_ExchangeRates } from '@ivy/domain/db/migration/Migration122to123_ExchangeRates';
import { Migration123to124_LoanIncludeDateTime } from './migration/Migration123to124_LoanIncludeDateTime';
import { Migration124to125_LoanEditDateTime } from './migration/Migration124to125_LoanEditDateTime';
import { Migration125to126_Tags } from '@ivy/domain/db/migration/Migration125to126_Tags';
import { Migration126to127_LoanRecordType } from './migration/Migration126to127_LoanRecordType';
import { Migration127to128_PaidForDateRecord } from './migration/Migration127to128_PaidForDateRecord';
import { Migration128to129_DeleteIsDeleted } from './migration/Migration128to129_DeleteIsDeleted';
import { Migration129to130_LoanIncludeNote } from './migration/Migration129to130_LoanIncludeNote';
import { Migration121to122_DeleteSEMigration } from './IvyRoomDatabaseAutoMigrations';
import { schema130 } from './schema/Schema130';
import { RoomDbModule } from '../di/RoomDbModule';

/**
 * @Database(entities = [AccountEntity, TransactionEntity, CategoryEntity, SettingsEntity, PlannedPaymentRuleEntity,
 *   UserEntity, ExchangeRateEntity, BudgetEntity, LoanEntity, LoanRecordEntity, TagEntity, TagAssociationEntity],
 *   autoMigrations = [AutoMigration(from = 121, to = 122, spec = IvyRoomDatabase.DeleteSEMigration::class)],
 *   version = 130, exportSchema = true)
 * @TypeConverters(RoomTypeConverters::class)  — conversions live in `@ivy/android/room/Room`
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

  static migrations(): Migration[] {
    return [
      new Migration105to106_TrnRecurringRules(),
      new Migration106to107_Wishlist(),
      new Migration107to108_Sync(),
      new Migration108to109_Users(),
      new Migration109to110_PlannedPayments(),
      new Migration110to111_PlannedPaymentRule(),
      new Migration111to112_User_testUser(),
      new Migration112to113_ExchangeRates(),
      new Migration113to114_Multi_Currency(),
      new Migration114to115_Category_Account_Icons(),
      new Migration115to116_Account_Include_In_Balance(),
      new Migration116to117_SalteEdgeIntgration(),
      new Migration117to118_Budgets(),
      new Migration118to119_Loans(),
      new Migration119to120_LoanTransactions(),
      new Migration120to121_DropWishlistItem(),
      new Migration121to122_DeleteSEMigration(),
      new Migration122to123_ExchangeRates(),
      new Migration123to124_LoanIncludeDateTime(),
      new Migration124to125_LoanEditDateTime(),
      new Migration125to126_Tags(),
      new Migration126to127_LoanRecordType(),
      new Migration127to128_PaidForDateRecord(),
      new Migration128to129_DeleteIsDeleted(),
      new Migration129to130_LoanIncludeNote(),
    ];
  }

  static create(applicationContext: AndroidContext): Effect.Effect<IvyRoomDatabase> {
    return RoomDatabase.open({
      name: IvyRoomDatabase.DB_NAME,
      directory: applicationContext.databasesDir,
      schema: schema130,
      migrations: IvyRoomDatabase.migrations(),
    }).pipe(Effect.map((room) => new IvyRoomDatabase(room)));
  }
}
