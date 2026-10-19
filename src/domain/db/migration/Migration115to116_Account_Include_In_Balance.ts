import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration115to116_Account_Include_In_Balance extends Migration {
  constructor() {
    super(115, 116);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE accounts ADD COLUMN includeInBalance INTEGER NOT NULL DEFAULT 1');
  }
}
