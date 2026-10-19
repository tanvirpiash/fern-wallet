import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration122to123_ExchangeRates extends Migration {
  constructor() {
    super(122, 123);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE exchange_rates ADD COLUMN manualOverride INTEGER NOT NULL DEFAULT 0');
  }
}
