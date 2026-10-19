import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appContext } from '@ivy/android/content/Context';
import { RoomDatabase } from '@ivy/android/room/Room';
import { UUID } from '@ivy/kotlin/UUID';
import { LoanType } from '../model/LoanType';
import { IvyRoomDatabase } from './IvyRoomDatabase';
import { Migration121to122_DeleteSEMigration } from './IvyRoomDatabaseAutoMigrations';
import { Migration123to124_LoanIncludeDateTime } from './migration/Migration123to124_LoanIncludeDateTime';
import { Migration124to125_LoanEditDateTime } from './migration/Migration124to125_LoanEditDateTime';
import { Migration126to127_LoanRecordType } from './migration/Migration126to127_LoanRecordType';
import { Migration129to130_LoanIncludeNote } from './migration/Migration129to130_LoanIncludeNote';
import { schema130 } from './schema/Schema130';
import { MigrationTestHelper } from '../../../test/room/MigrationTestHelper';

const TestDb = 'migration-test';

describe('IvyRoomDatabaseMigrationTest', () => {
  // @get:Rule MigrationTestHelper(instrumentation, IvyRoomDatabase::class.java, listOf(IvyRoomDatabase.DeleteSEMigration()), …)
  // NOTE(port): the auto-migration spec is passed as its generated migration (`Migration121to122_DeleteSEMigration`).
  let helper: MigrationTestHelper;

  beforeEach(() => {
    helper = new MigrationTestHelper('com.ivy.data.db.IvyRoomDatabase', [new Migration121to122_DeleteSEMigration()]);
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

    const newDb = await helper.runMigrationsAndValidate(TestDb, 130, true, new Migration129to130_LoanIncludeNote());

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
    await helper.runMigrationsAndValidate(TestDb, 124, true, new Migration123to124_LoanIncludeDateTime());
    const newDb = await helper.runMigrationsAndValidate(TestDb, 125, true, new Migration124to125_LoanEditDateTime());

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
    const newDb = await helper.runMigrationsAndValidate(TestDb, 127, true, new Migration126to127_LoanRecordType());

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
    const room = await Effect.runPromise(
      RoomDatabase.open({
        name: TestDb,
        directory: appContext.databasesDir,
        schema: schema130,
        migrations: IvyRoomDatabase.migrations(),
      }),
    );
    // NOTE(port): `RoomDatabase.open` runs Room's `onValidateSchema` after the migrations (against the schema's
    // createSql); the migrated schema is also validated against the exported 130.json (dropped tables, identity hash).
    helper.validate(room, 130);
    // openHelper.writableDatabase.close()
    await Effect.runPromise(room.close());
  });
});
