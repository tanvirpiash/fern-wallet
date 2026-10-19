import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration126to127_LoanRecordType extends Migration {
  constructor() {
    super(126, 127);
  }

  override migrate(db: SupportSQLiteDatabase): void {
    db.execSQL('ALTER TABLE loan_records ADD COLUMN loanRecordType TEXT NOT NULL DEFAULT \'DECREASE\'');
  }
}
