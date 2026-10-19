import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration111to112_User_testUser extends Migration {
  constructor() {
    super(111, 112);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE users ADD COLUMN testUser INTEGER NOT NULL DEFAULT 0');
  }
}
