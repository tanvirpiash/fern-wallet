import { Migration, type SupportSQLiteDatabase } from '@ivy/android/room/Room';

export class Migration120to121_DropWishlistItem extends Migration {
  constructor() {
    super(120, 121);
  }

  override migrate(database: SupportSQLiteDatabase): void {
    database.execSQL('DROP TABLE wishlist_items');
  }
}
