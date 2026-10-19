import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration113to114_Multi_Currency extends Migration {
  constructor() {
    super(113, 114);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE accounts ADD COLUMN currency TEXT');
    database.execSQL('ALTER TABLE transactions ADD COLUMN toAmount REAL');
  }
}
