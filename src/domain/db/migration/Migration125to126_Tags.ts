import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration125to126_Tags extends Migration {
  private static readonly TAGS_TABLE = 'tags';
  private static readonly TAGS_ASSOCIATION_TABLE = 'tags_association';

  constructor() {
    super(125, 126);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL(
      `CREATE TABLE IF NOT EXISTS \`${Migration125to126_Tags.TAGS_TABLE}\` (\`id\` TEXT NOT NULL, \`name\` TEXT NOT NULL, \`description\` TEXT, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`dateTime\` INTEGER NOT NULL, \`lastSyncedTime\` INTEGER NOT NULL, PRIMARY KEY(\`id\`))`,
    );

    database.execSQL(
      `CREATE TABLE IF NOT EXISTS \`${Migration125to126_Tags.TAGS_ASSOCIATION_TABLE}\` (\`tagId\` TEXT NOT NULL, \`associatedId\` TEXT NOT NULL, \`lastSyncedTime\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, PRIMARY KEY(\`tagId\`, \`associatedId\`))`,
    );
  }
}
