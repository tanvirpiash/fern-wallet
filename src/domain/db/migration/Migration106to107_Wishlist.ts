import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration106to107_Wishlist extends Migration {
  constructor() {
    super(106, 107);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('DROP TABLE wishlist_items');
    database.execSQL(
      'CREATE TABLE IF NOT EXISTS `wishlist_items` (`name` TEXT NOT NULL, `price` REAL NOT NULL, `accountId` TEXT NOT NULL, `categoryId` TEXT, `description` TEXT, `plannedDateTime` INTEGER, `orderNum` REAL NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
    );
  }
}
