import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration112to113_ExchangeRates extends Migration {
  constructor() {
    super(112, 113);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL(
      'CREATE TABLE IF NOT EXISTS `exchange_rates` (`baseCurrency` TEXT NOT NULL, `currency` TEXT NOT NULL, `rate` REAL NOT NULL, PRIMARY KEY(`baseCurrency`, `currency`))',
    );
  }
}
