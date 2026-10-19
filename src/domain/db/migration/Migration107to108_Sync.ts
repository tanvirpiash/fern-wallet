import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration107to108_Sync extends Migration {
  constructor() {
    super(107, 108);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    this.addSyncColumns(database, 'accounts');
    this.addSyncColumns(database, 'categories');
    this.addSyncColumns(database, 'settings');
    this.addSyncColumns(database, 'transactions');
  }

  private addSyncColumns(self: SupportSQLiteDatabase, tableName: string): void {
    self.execSQL(`ALTER TABLE ${tableName} ADD COLUMN isSynced INTEGER NOT NULL DEFAULT 0`);
    self.execSQL(`ALTER TABLE ${tableName} ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0`);
  }
}
