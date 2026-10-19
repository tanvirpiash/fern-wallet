import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration127to128_PaidForDateRecord extends Migration {
  constructor() {
    super(127, 128);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE transactions ADD COLUMN paidForDateTime INTEGER');
  }
}
