import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration114to115_Category_Account_Icons extends Migration {
  constructor() {
    super(114, 115);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE accounts ADD COLUMN icon TEXT');
    database.execSQL('ALTER TABLE categories ADD COLUMN icon TEXT');
  }
}
