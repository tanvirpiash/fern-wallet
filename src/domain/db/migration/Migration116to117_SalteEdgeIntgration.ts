import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration116to117_SalteEdgeIntgration extends Migration {
  constructor() {
    super(116, 117);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('ALTER TABLE accounts ADD COLUMN seAccountId TEXT');
    database.execSQL('ALTER TABLE categories ADD COLUMN seCategoryName TEXT');
    database.execSQL('ALTER TABLE transactions ADD COLUMN seTransactionId TEXT');
    database.execSQL('ALTER TABLE transactions ADD COLUMN seAutoCategoryId TEXT');
  }
}
