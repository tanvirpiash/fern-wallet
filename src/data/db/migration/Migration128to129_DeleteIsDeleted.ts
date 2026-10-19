import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration128to129_DeleteIsDeleted extends Migration {
  constructor() {
    super(128, 129);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    this.deleteDeletedFrom(database, 'accounts');
    this.deleteDeletedFrom(database, 'budgets');
    this.deleteDeletedFrom(database, 'categories');
    this.deleteDeletedFrom(database, 'loan_records');
    this.deleteDeletedFrom(database, 'loans');
    this.deleteDeletedFrom(database, 'planned_payment_rules');
    this.deleteDeletedFrom(database, 'settings');
    this.deleteDeletedFrom(database, 'tags');
    this.deleteDeletedFrom(database, 'tags_association');
    this.deleteDeletedFrom(database, 'transactions');
  }

  private deleteDeletedFrom(self: SupportSQLiteDatabase, tableName: string): void {
    self.execSQL(`DELETE FROM ${tableName} WHERE isDeleted = 1`);
  }
}
