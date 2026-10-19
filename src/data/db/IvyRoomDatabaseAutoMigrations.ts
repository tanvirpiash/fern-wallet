/**
 * Room-generated auto migrations of `IvyRoomDatabase` (what KSP emits as `IvyRoomDatabase_AutoMigration_121_122_Impl`).
 *
 *   @AutoMigration(from = 121, to = 122, spec = IvyRoomDatabase.DeleteSEMigration::class)
 *
 *   @DeleteColumn(tableName = "accounts", columnName = "seAccountId")
 *   @DeleteColumn(tableName = "transactions", columnName = "seTransactionId")
 *   @DeleteColumn(tableName = "transactions", columnName = "seAutoCategoryId")
 *   @DeleteColumn(tableName = "categories", columnName = "seCategoryName")
 *   class DeleteSEMigration : AutoMigrationSpec
 */
import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';
import { schema122 } from './schema/Schema122';

/** Tables whose columns changed between 121 and 122 (Room recreates them). */
const DELETE_SE_TABLES = ['accounts', 'transactions', 'categories'] as const;

export class Migration121to122_DeleteSEMigration extends Migration {
  constructor() {
    super(121, 122);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    for (const tableName of DELETE_SE_TABLES) {
      const table = schema122.tables.find((t) => t.tableName === tableName);
      if (table == null) throw new Error(`IllegalStateException: table ${tableName} missing from schema 122`);
      const newTable = `_new_${tableName}`;
      const columns = table.columns.map((c) => `\`${c}\``).join(', ');
      database.execSQL(table.createSql.replace(`\`${tableName}\``, `\`${newTable}\``));
      database.execSQL(`INSERT INTO \`${newTable}\` (${columns}) SELECT ${columns} FROM \`${tableName}\``);
      database.execSQL(`DROP TABLE \`${tableName}\``);
      database.execSQL(`ALTER TABLE \`${newTable}\` RENAME TO \`${tableName}\``);
    }
  }
}
