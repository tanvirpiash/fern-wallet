import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration123to124_LoanIncludeDateTime extends Migration {
  constructor() {
    super(123, 124);
  }

  override migrate(db: SupportSQLiteDatabase): void {
    db.execSQL('ALTER TABLE loans ADD COLUMN dateTime INTEGER NOT NULL DEFAULT 0');
  }
}
