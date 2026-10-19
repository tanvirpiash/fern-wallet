import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration119to120_LoanTransactions extends Migration {
  constructor() {
    super(119, 120);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE transactions ADD COLUMN loanId TEXT');
    database.execSQL('ALTER TABLE transactions ADD COLUMN loanRecordId TEXT');

    database.execSQL('ALTER TABLE loan_records ADD COLUMN interest INTEGER NOT NULL DEFAULT 0');
    database.execSQL('ALTER TABLE loan_records ADD COLUMN accountId TEXT');
    database.execSQL('ALTER TABLE loan_records ADD COLUMN convertedAmount REAL');
    database.execSQL('ALTER TABLE loans ADD COLUMN accountId TEXT');
  }
}
