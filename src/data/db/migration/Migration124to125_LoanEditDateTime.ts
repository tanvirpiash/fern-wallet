import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration124to125_LoanEditDateTime extends Migration {
  private static readonly LOANS_TABLE = 'loans';
  private static readonly LOANS_TEMP_TABLE = 'loans_temp';

  constructor() {
    super(124, 125);
  }

  override migrate(db: SupportSQLiteDatabase): void {
    const columns = 'name, amount, type, color, icon, orderNum, accountId, isSynced, isDeleted, dateTime, id';
    db.execSQL(
      `CREATE TABLE \`${Migration124to125_LoanEditDateTime.LOANS_TEMP_TABLE}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`type\` TEXT NOT NULL, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`accountId\` TEXT, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`dateTime\` INTEGER, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
    );
    db.execSQL(
      `INSERT INTO \`${Migration124to125_LoanEditDateTime.LOANS_TEMP_TABLE}\` (${columns} ) SELECT ${columns} FROM \`${Migration124to125_LoanEditDateTime.LOANS_TABLE}\``,
    );
    db.execSQL(`DROP TABLE \`${Migration124to125_LoanEditDateTime.LOANS_TABLE}\``);
    db.execSQL(
      `ALTER TABLE \`${Migration124to125_LoanEditDateTime.LOANS_TEMP_TABLE}\` RENAME TO \`${Migration124to125_LoanEditDateTime.LOANS_TABLE}\``,
    );
  }
}
