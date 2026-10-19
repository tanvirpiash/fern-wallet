import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration108to109_Users extends Migration {
  constructor() {
    super(108, 109);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL(
      'CREATE TABLE IF NOT EXISTS `users` (`email` TEXT NOT NULL, `authProviderType` TEXT NOT NULL, `firstName` TEXT NOT NULL, `lastName` TEXT, `profilePicture` TEXT, `color` INTEGER NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
    );
  }
}
