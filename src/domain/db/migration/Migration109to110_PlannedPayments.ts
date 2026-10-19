import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration109to110_PlannedPayments extends Migration {
  constructor() {
    super(109, 110);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('DROP TABLE transaction_recurring_rules');

    database.execSQL(
      'CREATE TABLE IF NOT EXISTS `transaction_recurring_rules` (`startDate` INTEGER, `intervalN` INTEGER, `intervalType` TEXT, `oneTime` INTEGER NOT NULL, `type` TEXT NOT NULL, `accountId` TEXT NOT NULL, `amount` REAL NOT NULL, `categoryId` TEXT, `title` TEXT, `description` TEXT, `isSynced` INTEGER NOT NULL, `isDeleted` INTEGER NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
    );
  }

  private addSyncColumns(self: SupportSQLiteDatabase, tableName: string): void {
    self.execSQL(`ALTER TABLE ${tableName} ADD COLUMN isSynced INTEGER NOT NULL DEFAULT 0`);
    self.execSQL(`ALTER TABLE ${tableName} ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0`);
  }
}
