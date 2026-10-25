/**
 * Database migrations, 105 → 130 (the SQL of the Kotlin app's Room migrations, verbatim). `openAppDatabase` walks
 * them by `PRAGMA user_version`; every step runs synchronously inside the open transaction.
 */
import type { SQLiteBindValue } from 'expo-sqlite';
import { schema122 } from './schema/schema122';

/** What a migration step may do with the database (synchronous, inside the migration transaction). */
export interface MigrationDb {
  exec(sql: string, args?: SQLiteBindValue[]): void;
  all(sql: string, args?: SQLiteBindValue[]): Record<string, unknown>[];
}

export interface Migration {
  readonly from: number;
  readonly to: number;
  migrate(db: MigrationDb): void;
}

/**
 * `ALTER TABLE … ADD COLUMN` unless the column exists. Room's exported schemas 113 and 119 (what a fresh install of
 * those versions created) already had a column that the next migration adds (`accounts.currency`,
 * `transactions.loanId`): Kotlin failed there with "duplicate column name" — so does a plain `ADD COLUMN`.
 */
function addColumnIfMissing(db: MigrationDb, table: string, column: string, definition: string): void {
  if (db.all(`PRAGMA table_info(${table})`).some((c) => c.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

/** 121 → 122 was a Room auto-migration (deleted the Salt Edge columns): Room rebuilds the changed tables. */
function deleteSaltEdgeColumns(db: MigrationDb): void {
  for (const tableName of ['accounts', 'transactions', 'categories']) {
    const table = schema122.tables.find((t) => t.tableName === tableName);
    if (table == null) throw new Error(`table ${tableName} missing from schema 122`);
    const newTable = `_new_${tableName}`;
    const columns = table.columns.map((c) => `\`${c}\``).join(', ');
    db.exec(table.createSql.replace(`\`${tableName}\``, `\`${newTable}\``));
    db.exec(`INSERT INTO \`${newTable}\` (${columns}) SELECT ${columns} FROM \`${tableName}\``);
    db.exec(`DROP TABLE \`${tableName}\``);
    db.exec(`ALTER TABLE \`${newTable}\` RENAME TO \`${tableName}\``);
  }
}

export const migrations: readonly Migration[] = [
  // 105 → 106 (Kotlin Migration105to106_TrnRecurringRules)
  {
    from: 105,
    to: 106,
    migrate(db) {
      const trnRulesTable =
        'CREATE TABLE IF NOT EXISTS `transaction_recurring_rules` (`startDate` INTEGER NOT NULL, `intervalSeconds` INTEGER NOT NULL, `type` TEXT NOT NULL, `accountId` TEXT NOT NULL, `amount` REAL NOT NULL, `categoryId` TEXT, `title` TEXT, `description` TEXT, `id` TEXT NOT NULL, PRIMARY KEY(`id`))';
      db.exec(trnRulesTable);

      db.exec('ALTER TABLE transactions ADD COLUMN recurringRuleId TEXT');
    },
  },
  // 106 → 107 (Kotlin Migration106to107_Wishlist)
  {
    from: 106,
    to: 107,
    migrate(db) {
      db.exec('DROP TABLE wishlist_items');
      db.exec(
        'CREATE TABLE IF NOT EXISTS `wishlist_items` (`name` TEXT NOT NULL, `price` REAL NOT NULL, `accountId` TEXT NOT NULL, `categoryId` TEXT, `description` TEXT, `plannedDateTime` INTEGER, `orderNum` REAL NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
      );
    },
  },
  // 107 → 108 (Kotlin Migration107to108_Sync)
  {
    from: 107,
    to: 108,
    migrate(db) {
      function addSyncColumns(tableName: string): void {
        db.exec(`ALTER TABLE ${tableName} ADD COLUMN isSynced INTEGER NOT NULL DEFAULT 0`);
        db.exec(`ALTER TABLE ${tableName} ADD COLUMN isDeleted INTEGER NOT NULL DEFAULT 0`);
      }

      addSyncColumns('accounts');
      addSyncColumns('categories');
      addSyncColumns('settings');
      addSyncColumns('transactions');
    },
  },
  // 108 → 109 (Kotlin Migration108to109_Users)
  {
    from: 108,
    to: 109,
    migrate(db) {
      db.exec(
        'CREATE TABLE IF NOT EXISTS `users` (`email` TEXT NOT NULL, `authProviderType` TEXT NOT NULL, `firstName` TEXT NOT NULL, `lastName` TEXT, `profilePicture` TEXT, `color` INTEGER NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
      );
    },
  },
  // 109 → 110 (Kotlin Migration109to110_PlannedPayments)
  {
    from: 109,
    to: 110,
    migrate(db) {
      db.exec('DROP TABLE transaction_recurring_rules');

      db.exec(
        'CREATE TABLE IF NOT EXISTS `transaction_recurring_rules` (`startDate` INTEGER, `intervalN` INTEGER, `intervalType` TEXT, `oneTime` INTEGER NOT NULL, `type` TEXT NOT NULL, `accountId` TEXT NOT NULL, `amount` REAL NOT NULL, `categoryId` TEXT, `title` TEXT, `description` TEXT, `isSynced` INTEGER NOT NULL, `isDeleted` INTEGER NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
      );
    },
  },
  // 110 → 111 (Kotlin Migration110to111_PlannedPaymentRule)
  {
    from: 110,
    to: 111,
    migrate(db) {
      db.exec('DROP TABLE transaction_recurring_rules');

      db.exec(
        'CREATE TABLE IF NOT EXISTS `planned_payment_rules` (`startDate` INTEGER, `intervalN` INTEGER, `intervalType` TEXT, `oneTime` INTEGER NOT NULL, `type` TEXT NOT NULL, `accountId` TEXT NOT NULL, `amount` REAL NOT NULL, `categoryId` TEXT, `title` TEXT, `description` TEXT, `isSynced` INTEGER NOT NULL, `isDeleted` INTEGER NOT NULL, `id` TEXT NOT NULL, PRIMARY KEY(`id`))',
      );
    },
  },
  // 111 → 112 (Kotlin Migration111to112_User_testUser)
  {
    from: 111,
    to: 112,
    migrate(db) {
      db.exec('ALTER TABLE users ADD COLUMN testUser INTEGER NOT NULL DEFAULT 0');
    },
  },
  // 112 → 113 (Kotlin Migration112to113_ExchangeRates)
  {
    from: 112,
    to: 113,
    migrate(db) {
      db.exec(
        'CREATE TABLE IF NOT EXISTS `exchange_rates` (`baseCurrency` TEXT NOT NULL, `currency` TEXT NOT NULL, `rate` REAL NOT NULL, PRIMARY KEY(`baseCurrency`, `currency`))',
      );
    },
  },
  // 113 → 114 (Kotlin Migration113to114_Multi_Currency)
  {
    from: 113,
    to: 114,
    migrate(db) {
      addColumnIfMissing(db, 'accounts', 'currency', 'TEXT');
      db.exec('ALTER TABLE transactions ADD COLUMN toAmount REAL');
    },
  },
  // 114 → 115 (Kotlin Migration114to115_Category_Account_Icons)
  {
    from: 114,
    to: 115,
    migrate(db) {
      db.exec('ALTER TABLE accounts ADD COLUMN icon TEXT');
      db.exec('ALTER TABLE categories ADD COLUMN icon TEXT');
    },
  },
  // 115 → 116 (Kotlin Migration115to116_Account_Include_In_Balance)
  {
    from: 115,
    to: 116,
    migrate(db) {
      db.exec('ALTER TABLE accounts ADD COLUMN includeInBalance INTEGER NOT NULL DEFAULT 1');
    },
  },
  // 116 → 117 (Kotlin Migration116to117_SalteEdgeIntgration)
  {
    from: 116,
    to: 117,
    migrate(db) {
      db.exec('ALTER TABLE accounts ADD COLUMN seAccountId TEXT');
      db.exec('ALTER TABLE categories ADD COLUMN seCategoryName TEXT');
      db.exec('ALTER TABLE transactions ADD COLUMN seTransactionId TEXT');
      db.exec('ALTER TABLE transactions ADD COLUMN seAutoCategoryId TEXT');
    },
  },
  // 117 → 118 (Kotlin Migration117to118_Budgets)
  {
    from: 117,
    to: 118,
    migrate(db) {
      const tableName = 'budgets';
      db.exec(
        `CREATE TABLE IF NOT EXISTS \`${tableName}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`categoryIdsSerialized\` TEXT, \`accountIdsSerialized\` TEXT, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`orderId\` REAL NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
      );
    },
  },
  // 118 → 119 (Kotlin Migration118to119_Loans)
  {
    from: 118,
    to: 119,
    migrate(db) {
      const LOANS_TABLE = 'loans';
      const LOAN_RECORDS_TABLE = 'loan_records';

      db.exec(
        `CREATE TABLE IF NOT EXISTS \`${LOANS_TABLE}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`type\` TEXT NOT NULL, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
      );

      db.exec(
        `CREATE TABLE IF NOT EXISTS \`${LOAN_RECORDS_TABLE}\` (\`loanId\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`note\` TEXT, \`dateTime\` INTEGER NOT NULL, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
      );
    },
  },
  // 119 → 120 (Kotlin Migration119to120_LoanTransactions)
  {
    from: 119,
    to: 120,
    migrate(db) {
      addColumnIfMissing(db, 'transactions', 'loanId', 'TEXT');
      db.exec('ALTER TABLE transactions ADD COLUMN loanRecordId TEXT');

      db.exec('ALTER TABLE loan_records ADD COLUMN interest INTEGER NOT NULL DEFAULT 0');
      db.exec('ALTER TABLE loan_records ADD COLUMN accountId TEXT');
      db.exec('ALTER TABLE loan_records ADD COLUMN convertedAmount REAL');
      db.exec('ALTER TABLE loans ADD COLUMN accountId TEXT');
    },
  },
  // 120 → 121 (Kotlin Migration120to121_DropWishlistItem)
  {
    from: 120,
    to: 121,
    migrate(db) {
      db.exec('DROP TABLE wishlist_items');
    },
  },
  // 121 → 122 (Room auto-migration DeleteSEMigration)
  { from: 121, to: 122, migrate: deleteSaltEdgeColumns },
  // 122 → 123 (Kotlin Migration122to123_ExchangeRates)
  {
    from: 122,
    to: 123,
    migrate(db) {
      db.exec('ALTER TABLE exchange_rates ADD COLUMN manualOverride INTEGER NOT NULL DEFAULT 0');
    },
  },
  // 123 → 124 (Kotlin Migration123to124_LoanIncludeDateTime)
  {
    from: 123,
    to: 124,
    migrate(db) {
      db.exec('ALTER TABLE loans ADD COLUMN dateTime INTEGER NOT NULL DEFAULT 0');
    },
  },
  // 124 → 125 (Kotlin Migration124to125_LoanEditDateTime)
  {
    from: 124,
    to: 125,
    migrate(db) {
      const LOANS_TABLE = 'loans';
      const LOANS_TEMP_TABLE = 'loans_temp';

      const columns = 'name, amount, type, color, icon, orderNum, accountId, isSynced, isDeleted, dateTime, id';
      db.exec(
        `CREATE TABLE \`${LOANS_TEMP_TABLE}\` (\`name\` TEXT NOT NULL, \`amount\` REAL NOT NULL, \`type\` TEXT NOT NULL, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`accountId\` TEXT, \`isSynced\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`dateTime\` INTEGER, \`id\` TEXT NOT NULL, PRIMARY KEY(\`id\`))`,
      );
      db.exec(`INSERT INTO \`${LOANS_TEMP_TABLE}\` (${columns} ) SELECT ${columns} FROM \`${LOANS_TABLE}\``);
      db.exec(`DROP TABLE \`${LOANS_TABLE}\``);
      db.exec(`ALTER TABLE \`${LOANS_TEMP_TABLE}\` RENAME TO \`${LOANS_TABLE}\``);
    },
  },
  // 125 → 126 (Kotlin Migration125to126_Tags)
  {
    from: 125,
    to: 126,
    migrate(db) {
      const TAGS_TABLE = 'tags';
      const TAGS_ASSOCIATION_TABLE = 'tags_association';

      db.exec(
        `CREATE TABLE IF NOT EXISTS \`${TAGS_TABLE}\` (\`id\` TEXT NOT NULL, \`name\` TEXT NOT NULL, \`description\` TEXT, \`color\` INTEGER NOT NULL, \`icon\` TEXT, \`orderNum\` REAL NOT NULL, \`isDeleted\` INTEGER NOT NULL, \`dateTime\` INTEGER NOT NULL, \`lastSyncedTime\` INTEGER NOT NULL, PRIMARY KEY(\`id\`))`,
      );

      db.exec(
        `CREATE TABLE IF NOT EXISTS \`${TAGS_ASSOCIATION_TABLE}\` (\`tagId\` TEXT NOT NULL, \`associatedId\` TEXT NOT NULL, \`lastSyncedTime\` INTEGER NOT NULL, \`isDeleted\` INTEGER NOT NULL, PRIMARY KEY(\`tagId\`, \`associatedId\`))`,
      );
    },
  },
  // 126 → 127 (Kotlin Migration126to127_LoanRecordType)
  {
    from: 126,
    to: 127,
    migrate(db) {
      db.exec("ALTER TABLE loan_records ADD COLUMN loanRecordType TEXT NOT NULL DEFAULT 'DECREASE'");
    },
  },
  // 127 → 128 (Kotlin Migration127to128_PaidForDateRecord)
  {
    from: 127,
    to: 128,
    migrate(db) {
      db.exec('ALTER TABLE transactions ADD COLUMN paidForDateTime INTEGER');
    },
  },
  // 128 → 129 (Kotlin Migration128to129_DeleteIsDeleted)
  {
    from: 128,
    to: 129,
    migrate(db) {
      function deleteDeletedFrom(tableName: string): void {
        db.exec(`DELETE FROM ${tableName} WHERE isDeleted = 1`);
      }

      deleteDeletedFrom('accounts');
      deleteDeletedFrom('budgets');
      deleteDeletedFrom('categories');
      deleteDeletedFrom('loan_records');
      deleteDeletedFrom('loans');
      deleteDeletedFrom('planned_payment_rules');
      deleteDeletedFrom('settings');
      deleteDeletedFrom('tags');
      deleteDeletedFrom('tags_association');
      deleteDeletedFrom('transactions');
    },
  },
  // 129 → 130 (Kotlin Migration129to130_LoanIncludeNote)
  {
    from: 129,
    to: 130,
    migrate(db) {
      db.exec('ALTER TABLE loans ADD COLUMN note TEXT');
    },
  },
];
