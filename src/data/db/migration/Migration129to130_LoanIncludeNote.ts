import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration129to130_LoanIncludeNote extends Migration {
  constructor() {
    super(129, 130);
  }

  override migrate(db: SupportSQLiteDatabase): void {
    db.execSQL('ALTER TABLE loans ADD COLUMN note TEXT');
  }
}
