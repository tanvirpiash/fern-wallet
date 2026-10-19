import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration105to106_TrnRecurringRules extends Migration {
  constructor() {
    super(105, 106);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    const trnRulesTable =
      'CREATE TABLE IF NOT EXISTS `transaction_recurring_rules` (`startDate` INTEGER NOT NULL, `intervalSeconds` INTEGER NOT NULL, `type` TEXT NOT NULL, `accountId` TEXT NOT NULL, `amount` REAL NOT NULL, `categoryId` TEXT, `title` TEXT, `description` TEXT, `id` TEXT NOT NULL, PRIMARY KEY(`id`))';
    database.execSQL(trnRulesTable);

    database.execSQL('ALTER TABLE transactions ADD COLUMN recurringRuleId TEXT');
  }
}
