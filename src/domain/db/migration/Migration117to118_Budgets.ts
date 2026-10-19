import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration117to118_Budgets extends Migration {
  constructor() {
    super(117, 118);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    const tableName = 'budgets';
    database.execSQL(
      `CREATE TABLE IF NOT EXISTS \`${tableName}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`categoryIdsSerialized\` TEXT, \`accountIdsSerialized\` TEXT, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`orderId\` REAL NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
    );
  }
}
