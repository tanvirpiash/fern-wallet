import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appContext } from '@ivy/android/content/Context';
import { openDatabaseSync } from 'expo-sqlite';
import { prepareDatabase } from '@ivy/core/db/database';
import { UUID } from '@ivy/kotlin/UUID';
import { LoanType } from '../model/LoanType';
import { MigrationTestHelper, migrationFrom } from '../../../test/room/MigrationTestHelper';

const TestDb = 'migration-test';

describe('IvyRoomDatabaseMigrationTest', () => {
  // @get:Rule MigrationTestHelper(instrumentation, IvyRoomDatabase::class.java, listOf(IvyRoomDatabase.DeleteSEMigration()), …)
  // NOTE(port): the auto-migration spec is passed as the 121 → 122 migration (`migrations.ts`).
  let helper: MigrationTestHelper;

  beforeEach(() => {
    helper = new MigrationTestHelper('com.ivy.data.db.IvyRoomDatabase', [migrationFrom(121)]);
  });

  afterEach(() => {
    helper.finished();
  });

  it('migrate129to130_LoanIncludeNote', async () => {
    {
      const db = helper.createDatabase(TestDb, 129);
      const insertSql = `INSERT INTO loans (name, amount, type, color, icon, orderNum, accountId, isSynced, isDeleted, dateTime, id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;

      const preparedStatement = db.compileStatement(insertSql);
      // Bind values
      preparedStatement.bindString(1, 'Loan 1');
      preparedStatement.bindDouble(2, 123.5);
      preparedStatement.bindString(3, LoanType.BORROW); // Assuming you store enum as name
      preparedStatement.bindLong(4, 13);
      preparedStatement.bindString(5, 'ic');
      preparedStatement.bindDouble(6, 3.14);
      preparedStatement.bindString(7, UUID.randomUUID());
      preparedStatement.bindLong(8, 1);
      preparedStatement.bindLong(9, 0);
      preparedStatement.bindString(10, '');
      preparedStatement.bindString(11, UUID.randomUUID());
      preparedStatement.executeInsert();
      db.close();
    }

    const newDb = await helper.runMigrationsAndValidate(TestDb, 130, true, migrationFrom(129));

    const cursor = newDb.query('SELECT * FROM loans');
    expect(cursor.moveToFirst()).toBe(true);
    expect(cursor.getString(0)).toBe('Loan 1');
    expect(cursor.getDouble(1)).toBe(123.5);
    expect(cursor.getString(2)).toBe(LoanType.BORROW);
    newDb.close();
  });

  it('migrate123to125_LoanDateTime', async () => {
    // given
    {
      const db = helper.createDatabase(TestDb, 123);
      // Database has schema version 1. Insert some data using SQL queries.
      // You can't use DAO classes because they expect the latest schema.
      const insertSql = `INSERT INTO loans (name, amount, type, color, icon, orderNum, accountId, isSynced, isDeleted, id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;

      // Assuming you have an instance of LoanEntity named loanEntity
      const preparedStatement = db.compileStatement(insertSql);
      // Bind the values from your LoanEntity instance to the prepared statement
      preparedStatement.bindString(1, 'Loan 1');
      preparedStatement.bindDouble(2, 123.5);
      preparedStatement.bindString(3, LoanType.BORROW); // Assuming you store enum as name
      preparedStatement.bindLong(4, 13);
      preparedStatement.bindString(5, 'ic');
      preparedStatement.bindDouble(6, 3.14);
      preparedStatement.bindString(7, UUID.randomUUID());
      preparedStatement.bindLong(8, 1);
      preparedStatement.bindLong(9, 0);
      preparedStatement.bindString(10, UUID.randomUUID());
      preparedStatement.executeInsert();
      db.close();
    }

    // when
    await helper.runMigrationsAndValidate(TestDb, 124, true, migrationFrom(123));
    const newDb = await helper.runMigrationsAndValidate(TestDb, 125, true, migrationFrom(124));

    // then
    const cursor = newDb.query('SELECT * FROM loans');
    expect(cursor.moveToFirst()).toBe(true);
    expect(cursor.getString(0)).toBe('Loan 1');
    expect(cursor.getDouble(1)).toBe(123.5);
    expect(cursor.getString(2)).toBe(LoanType.BORROW);
    newDb.close();
  });

  it('migrate126to127_LoanRecordType', async () => {
    // given
    const loanId = UUID.randomUUID();
    const noteString = 'here is your note';
    {
      const db = helper.createDatabase(TestDb, 126);
      // Database has schema version 1. Insert some data using SQL queries.
      // You can't use DAO classes because they expect the latest schema.
      const insertSql = `INSERT INTO loan_records (loanId, amount, note, dateTime, interest, accountId, convertedAmount, isSynced, isDeleted, id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`;
      // Assuming you have an instance of LoanRecordEntity named loanRecordEntity
      const preparedStatement = db.compileStatement(insertSql);
      // Bind the values from your LoanRecordEntity instance to the prepared statement
      preparedStatement.bindString(1, loanId);
      preparedStatement.bindDouble(2, 123.5);
      preparedStatement.bindString(3, noteString);
      preparedStatement.bindString(4, 'this will fail, LocalDateTimeNeeded');
      preparedStatement.bindLong(5, 0); // interest
      preparedStatement.bindString(6, UUID.randomUUID());
      preparedStatement.bindDouble(7, 3.14); // convertedAmount
      preparedStatement.bindLong(8, 1);
      preparedStatement.bindLong(9, 0);
      preparedStatement.bindString(10, UUID.randomUUID());
      preparedStatement.executeInsert();
      db.close();
    }

    // when
    const newDb = await helper.runMigrationsAndValidate(TestDb, 127, true, migrationFrom(126));

    // then
    const cursor = newDb.query('SELECT * FROM loan_records');
    expect(cursor.moveToFirst()).toBe(true);
    expect(cursor.getString(0)).toBe(loanId);
    expect(cursor.getDouble(1)).toBe(123.5);
    expect(cursor.getString(2)).toBe(noteString);
    expect(cursor.getString(10)).toBe('DECREASE');
    newDb.close();
  });

  it('migrateAll', async () => {
    // given:
    // Create earliest version of the database:
    // for Ivy Wallet versions below 106 are broken :/
    helper.createDatabase(TestDb, 106).close();

    // then:
    // Open latest version of the database.
    // Room validates and executes all migrations.
    // `Room.databaseBuilder(targetContext, IvyRoomDatabase::class.java, TestDb).addMigrations(*migrations()).build()`
    const db = openDatabaseSync(TestDb, {}, appContext.databasesDir);
    prepareDatabase(db);
    // NOTE(port): `prepareDatabase` runs Room's `onValidateSchema` after the migrations (against the schema's
    // createSql); the migrated schema is also validated against the exported 130.json (dropped tables, identity hash).
    helper.validate(db, 130);
    // openHelper.writableDatabase.close()
    db.closeSync();
  });
});
