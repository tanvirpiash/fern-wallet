import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { Instant, LocalDateTime, ZoneOffset } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { LoanType } from '../model/LoanType';
import { Migration121to122_DeleteSEMigration } from './IvyRoomDatabaseAutoMigrations';
import { Migration128to129_DeleteIsDeleted } from './migration/Migration128to129_DeleteIsDeleted';
import { MigrationTestHelper, type Cursor, type SupportSQLiteDatabase } from '../../../test/room/MigrationTestHelper';

const TestDb = 'migration-test';

describe('Migration128to129Test', () => {
  // @get:Rule MigrationTestHelper(instrumentation, IvyRoomDatabase::class.java, listOf(IvyRoomDatabase.DeleteSEMigration()), …)
  let helper: MigrationTestHelper;

  beforeEach(() => {
    helper = new MigrationTestHelper('com.ivy.data.db.IvyRoomDatabase', [new Migration121to122_DeleteSEMigration()]);
  });

  afterEach(() => {
    helper.finished();
  });

  const migration = new Migration128to129_DeleteIsDeleted();

  it('deletesDeletedTransactions', () =>
    migrationTestCase(
      /* tableName = */ 'transactions',
      /* dataBeforeMigration = */ (db) => {
        insertTransaction(db, /* title = */ 'Trn 1', /* isDeleted = */ false);
        insertTransaction(db, /* title = */ 'Trn 2', /* isDeleted = */ true);
        insertTransaction(db, /* title = */ 'Trn 3', /* isDeleted = */ true);
      },
      /* dataAfterMigration = */ (cursor) => {
        expect(cursor.moveToFirst()).toBe(true);
        expect(cursor.getString(cursor.getColumnIndexOrThrow('title'))).toBe('Trn 1');
        expect(cursor.moveToNext()).toBe(false);
      },
    ));

  function insertTransaction(self: SupportSQLiteDatabase, title: string, isDeleted: boolean): void {
    const sql = `INSERT INTO transactions (
    accountId, type, amount, toAccountId, toAmount, title,
    description, dateTime, categoryId, dueDate, recurringRuleId,
    paidForDateTime, attachmentUrl, loanId, loanRecordId, isSynced,
    isDeleted, id
) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
)`;
    const statement = self.compileStatement(sql);

    const id = UUID.randomUUID();
    const accountId = UUID.randomUUID();
    const type = TransactionType.INCOME;
    const amount = 10.0;
    const isSynced = true;

    statement.bindString(1, accountId);
    statement.bindString(2, type);
    statement.bindDouble(3, amount);
    statement.bindString(4, UUID.randomUUID());
    statement.bindNull(5);
    statement.bindString(6, title);
    statement.bindNull(7);
    statement.bindLong(8, Instant.EPOCH.toEpochMilli()); // Use the correct format for dateTime
    statement.bindNull(9);
    statement.bindNull(10);
    statement.bindNull(11);
    statement.bindNull(12);
    statement.bindNull(13);
    statement.bindNull(14);
    statement.bindNull(15);
    statement.bindLong(16, isSynced ? 1 : 0);
    statement.bindLong(17, isDeleted ? 1 : 0);
    statement.bindString(18, id);

    statement.executeInsert();
  }

  it('deleteDeletedAccounts', () =>
    migrationTestCase(
      /* tableName = */ 'accounts',
      /* dataBeforeMigration = */ (db) => {
        insertAccount(db, /* name = */ 'Acc 1', /* isDeleted = */ true);
        insertAccount(db, /* name = */ 'Acc 2', /* isDeleted = */ false);
        insertAccount(db, /* name = */ 'Acc 3', /* isDeleted = */ true);
      },
      /* dataAfterMigration = */ (cursor) => {
        expect(cursor.moveToFirst()).toBe(true);
        expect(cursor.getString(cursor.getColumnIndexOrThrow('name'))).toBe('Acc 2');
        expect(cursor.moveToNext()).toBe(false);
      },
    ));

  function insertAccount(self: SupportSQLiteDatabase, name: string, isDeleted: boolean): void {
    const sql = `INSERT INTO accounts (
    name, currency, color, icon, orderNum, includeInBalance,
    isSynced, isDeleted, id
) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?
)`;
    const statement = self.compileStatement(sql);

    const id = UUID.randomUUID();
    const currency = 'USD'; // Dummy currency
    const color = 0xffffff; // Dummy color (white)
    const icon = 'default_icon'; // Dummy icon
    const orderNum = 1.0;
    const includeInBalance = true;
    const isSynced = true;

    statement.bindString(1, name);
    statement.bindString(2, currency);
    statement.bindLong(3, color);
    statement.bindString(4, icon);
    statement.bindDouble(5, orderNum);
    statement.bindLong(6, includeInBalance ? 1 : 0);
    statement.bindLong(7, isSynced ? 1 : 0);
    statement.bindLong(8, isDeleted ? 1 : 0);
    statement.bindString(9, id);

    statement.executeInsert();
  }

  it('deleteDeletedCategories', () =>
    migrationTestCase(
      /* tableName = */ 'categories',
      /* dataBeforeMigration = */ (db) => {
        insertCategory(db, /* name = */ 'Category 1', /* isDeleted = */ true);
        insertCategory(db, /* name = */ 'Category 2', /* isDeleted = */ false);
      },
      /* dataAfterMigration = */ (cursor) => {
        expect(cursor.moveToFirst()).toBe(true);
        expect(cursor.getString(cursor.getColumnIndexOrThrow('name'))).toBe('Category 2');
        expect(cursor.moveToNext()).toBe(false);
      },
    ));

  function insertCategory(self: SupportSQLiteDatabase, name: string, isDeleted: boolean): void {
    const sql = `INSERT INTO categories (
    name, color, icon, orderNum, isSynced, isDeleted, id
) VALUES (
    ?, ?, ?, ?, ?, ?, ?
)`;
    const statement = self.compileStatement(sql);

    const id = UUID.randomUUID();
    const color = 0xffffff; // Dummy color (white)
    const icon = 'default_icon'; // Dummy icon
    const orderNum = 1.0;
    const isSynced = true;

    statement.bindString(1, name);
    statement.bindLong(2, color);
    statement.bindString(3, icon);
    statement.bindDouble(4, orderNum);
    statement.bindLong(5, isSynced ? 1 : 0);
    statement.bindLong(6, isDeleted ? 1 : 0);
    statement.bindString(7, id);

    statement.executeInsert();
  }

  it('deleteDeletedLoans', () =>
    migrationTestCase(
      /* tableName = */ 'loans',
      /* dataBeforeMigration = */ (db) => {
        insertLoan(db, /* name = */ 'Loan 1', /* isDeleted = */ false);
        insertLoan(db, /* name = */ 'Loan 2', /* isDeleted = */ true);
      },
      /* dataAfterMigration = */ (cursor) => {
        expect(cursor.moveToFirst()).toBe(true);
        expect(cursor.getString(cursor.getColumnIndexOrThrow('name'))).toBe('Loan 1');
        expect(cursor.moveToNext()).toBe(false);
      },
    ));

  function insertLoan(
    self: SupportSQLiteDatabase,
    name: string,
    isDeleted: boolean,
    type: LoanType = LoanType.LEND,
    amount = 10.0,
  ): void {
    const sql = `INSERT INTO loans (
    name, amount, type, color, icon, orderNum, accountId,
    isSynced, isDeleted, dateTime, id
) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
)`;
    const statement = self.compileStatement(sql);

    const id = UUID.randomUUID();
    const color = 0xffffff; // Dummy color (white)
    const icon = 'default_icon'; // Dummy icon
    const orderNum = 1.0;
    const accountId = UUID.randomUUID(); // Dummy accountId
    const isSynced = true;
    // Convert LocalDateTime to epoch milli
    const dateTime = LocalDateTime.now().toEpochSecond(ZoneOffset.UTC) * 1000;

    statement.bindString(1, name);
    statement.bindDouble(2, amount);
    statement.bindString(3, type);
    statement.bindLong(4, color);
    statement.bindString(5, icon);
    statement.bindDouble(6, orderNum);
    statement.bindString(7, accountId);
    statement.bindLong(8, isSynced ? 1 : 0);
    statement.bindLong(9, isDeleted ? 1 : 0);
    statement.bindLong(10, dateTime);
    statement.bindString(11, id);

    statement.executeInsert();
  }

  async function migrationTestCase(
    tableName: string,
    dataBeforeMigration: (db: SupportSQLiteDatabase) => void,
    dataAfterMigration: (cursor: Cursor) => void,
  ): Promise<void> {
    // Given
    {
      const db = helper.createDatabase(TestDb, 128);
      dataBeforeMigration(db);
      db.close();
    }

    // When
    const newDb = await helper.runMigrationsAndValidate(TestDb, 129, true, migration);

    // Then
    dataAfterMigration(newDb.query(`SELECT * FROM ${tableName}`));
    newDb.close();
  }
});
