import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration118to119_Loans extends Migration {
  private static readonly LOANS_TABLE = 'loans';
  private static readonly LOAN_RECORDS_TABLE = 'loan_records';

  constructor() {
    super(118, 119);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL(
      `CREATE TABLE IF NOT EXISTS \`${Migration118to119_Loans.LOANS_TABLE}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`type\` TEXT NOT NULL, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
    );

    database.execSQL(
      `CREATE TABLE IF NOT EXISTS \`${Migration118to119_Loans.LOAN_RECORDS_TABLE}\` (\`loanId\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`note\` TEXT, \`dateTime\` INTEGER NOT NULL, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
    );
  }
}
