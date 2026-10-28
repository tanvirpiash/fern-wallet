/**
 * Characterization tests for the merged CSV importer. `test/resources/csv/expected.json` was written by the old
 * Kotlin-port importers (`CSVImporter` for app exports, `CSVImporterV2` for the manual mapping) on the same sample
 * files before they were deleted: the merged importer must store exactly the same accounts, categories and
 * transactions and report the same result.
 *
 * Re-recorded 2026-10-25 (one-zone rule, `@fern/core/time/clock`): app-export dates parsed with a pattern are the
 * CSV's wall clock in the app zone; Kotlin's `convertLocalToUTC` stored them one zone offset early (the fixture's
 * UTC+6: −6 h). Only those `dateTime` / `dueDate` values moved (+21600000 ms); nothing else changed.
 * Re-recorded again 2026-10-25: a timestamp with an offset is that moment (Spendee's `…+01:00` rows moved +5 h,
 * 18000000 ms); Kotlin dropped the offset.
 *
 * Re-recorded 2026-10-25 (decimal separators, `normalizeNumberText`): `wallet-budgetbakers.csv`'s "-12,50" row
 * (normalized to "-12 50") now imports as 12.5 — Kotlin skipped it silently; its category is now created first
 * (Groceries / Salary swap colors and orderNum). Nothing else changed.
 *
 * Changed 2026-10-25 (deliberate departure): a manually mapped transfer sends its "Amount" (Kotlin used "To Amount"
 * for both sides) — `manual.csv#monthFirst`'s transfer amount 85.5 → 100.
 *
 * Re-recorded 2026-10-25 (CSV dates, `./csvDates`): app imports list their failed rows (Kotlin's list was always
 * empty); one day / month order per file — Fortune City mixes both, so its ambiguous "1/5/2023 3:04 PM" follows the
 * locale (tests: en-US, January 5; was May 1); the manual import's date-only rows are at 12:00 (were 00:00).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCsv } from '@fern/core/csv/opencsv';
import { queryAll } from '@fern/core/db/database';
import { encodeUtf16 } from '@fern/features/backup/logic/textEncoding';
import {
  CSV_RESOURCES,
  dumpWallet,
  freshWallet,
  readCsvResource,
  trimmedRows,
  useFixedClock,
} from '../../../../test/csvImportFixture';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { DateMetadata, INITIAL_MAPPINGS, type ColumnMapping, type ColumnMappings } from './columnMapping';
import { EMPTY_IMPORT_RESULT, importMappedCsv, importSourceCsv } from './csvImporter';
import { importCsvFile, importFile } from './importFile';
import { ImportType } from './importType';
import { normalizeCsv, sourceMapping } from './sourceMappings';

const SOURCE_CASES: readonly (readonly [string, ImportType])[] = [
  ['original-app-v1.csv', ImportType.ORIGINAL_APP],
  ['original-app-v2.csv', ImportType.ORIGINAL_APP],
  ['money-manager.csv', ImportType.MONEY_MANAGER],
  ['wallet-budgetbakers.csv', ImportType.WALLET_BY_BUDGET_BAKERS],
  ['spendee.csv', ImportType.SPENDEE],
  ['monefy.csv', ImportType.MONEFY],
  ['one-money.csv', ImportType.ONE_MONEY],
  ['bluecoins.csv', ImportType.BLUE_COINS],
  ['ktw-money-manager.csv', ImportType.KTW_MONEY_MANAGER],
  ['fortune-city.csv', ImportType.FORTUNE_CITY],
  ['financisto.csv', ImportType.FINANCISTO],
];

function mapped<M>(mapping: ColumnMapping<M>, index: number, metadata: M = mapping.metadata): ColumnMapping<M> {
  return { ...mapping, index, name: `col${index}`, metadata };
}

const MAPPED_CASES: Record<string, ColumnMappings> = {
  monthFirst: {
    ...INITIAL_MAPPINGS,
    date: mapped(INITIAL_MAPPINGS.date, 0, DateMetadata.MonthFirst),
    account: mapped(INITIAL_MAPPINGS.account, 1),
    accountCurrency: mapped(INITIAL_MAPPINGS.accountCurrency, 2),
    type: mapped(INITIAL_MAPPINGS.type, 3, { income: 'Got', expense: 'Spent', transfer: 'Moved' }),
    amount: mapped(INITIAL_MAPPINGS.amount, 4),
    toAccount: mapped(INITIAL_MAPPINGS.toAccount, 5),
    toAccountCurrency: mapped(INITIAL_MAPPINGS.toAccountCurrency, 6),
    toAmount: mapped(INITIAL_MAPPINGS.toAmount, 7),
    category: mapped(INITIAL_MAPPINGS.category, 8),
    title: mapped(INITIAL_MAPPINGS.title, 9),
    description: mapped(INITIAL_MAPPINGS.description, 10),
  },
  dateFirstMultipliers: {
    ...INITIAL_MAPPINGS,
    date: mapped(INITIAL_MAPPINGS.date, 0),
    account: mapped(INITIAL_MAPPINGS.account, 1),
    type: mapped(INITIAL_MAPPINGS.type, 4, { income: '', expense: '', transfer: null }),
    amount: mapped(INITIAL_MAPPINGS.amount, 4, -100),
    toAccount: mapped(INITIAL_MAPPINGS.toAccount, 5),
    toAmount: mapped(INITIAL_MAPPINGS.toAmount, 7, 10),
    category: mapped(INITIAL_MAPPINGS.category, 8),
    title: mapped(INITIAL_MAPPINGS.title, 10),
  },
};

const golden = JSON.parse(fs.readFileSync(path.join(CSV_RESOURCES, 'expected.json'), 'utf8')) as Record<
  string,
  { result: unknown; wallet: unknown }
>;

const noProgress = (): void => undefined;

function tempFile(name: string, bytes: Uint8Array | string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fern-csv-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, bytes);
  return `file://${file}`;
}

describe('CSV importer', () => {
  beforeEach(async () => {
    useFixedClock();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await freshWallet();
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('imports app exports like the old CSVImporter', () => {
    it.each(SOURCE_CASES)('%s (%s)', async (file, type) => {
      // given
      const csv = normalizeCsv(readCsvResource(file), type);

      // when
      const result = await importSourceCsv(csv, sourceMapping(type, csv.split('\n')[0] ?? null), noProgress);

      // then
      expect({ result, wallet: await dumpWallet() }).toEqual(golden[file]);
    });
  });

  it('a transfer the repository rules reject (same account, no destination) fails its row, not counted as imported', async () => {
    // they were dropped on save but reported as imported ("3 imported, 0 failed", 1 stored)
    const csv = [
      'Date,Title,Category,Account,Amount,Type,Transfer Amount,To Account,Description,Due Date',
      '15/01/2023 14:30,Coffee,Food,Cash,3.50,EXPENSE,,,,',
      '16/01/2023 09:00,Move,,Cash,,TRANSFER,50.00,Cash,,',
      '17/01/2023 09:00,Move2,,Cash,,TRANSFER,20.00,,,',
    ].join('\n');
    const type = ImportType.ORIGINAL_APP;

    const result = await importSourceCsv(csv, sourceMapping(type, csv.split('\n')[0] ?? null), noProgress);

    expect(result.transactionsImported).toBe(1);
    expect(result.failedRows.map((it) => it.index)).toEqual([3, 4]);
    expect(await queryAll('SELECT title FROM transactions')).toEqual([{ title: 'Coffee' }]);
  });

  it("a row's currency picks the account of that name in that currency; another currency gets its own account", async () => {
    // the wallet's "Cash" is USD: merged by name alone, 100 EUR became 100 USD
    const csv = [
      'Date,Title,Category,Account,Amount,Currency,Type,Transfer Amount,Transfer Currency,To Account,Receive Amount,Receive Currency,Description,Due Date,ID',
      '2023-01-15 14:30:00,Euros,Food,cash,100,EUR,EXPENSE,,,,,,,,',
      '2023-01-16 14:30:00,Dollars,Food,Cash,5,USD,EXPENSE,,,,,,,,',
      '2023-01-17 14:30:00,Euros again,Food,CASH,7,EUR,EXPENSE,,,,,,,,',
    ].join('\n');
    const type = ImportType.ORIGINAL_APP;

    const result = await importSourceCsv(csv, sourceMapping(type, csv.split('\n')[0] ?? null), noProgress);

    expect(result.accountsImported).toBe(1);
    expect(
      await queryAll(
        'SELECT t.title, t.amount, a.name, a.currency FROM transactions t JOIN accounts a ON a.id = t.accountId ORDER BY t.dateTime',
      ),
    ).toEqual([
      { title: 'Euros', amount: 100, name: 'cash', currency: 'EUR' },
      { title: 'Dollars', amount: 5, name: 'Cash', currency: 'USD' },
      { title: 'Euros again', amount: 7, name: 'cash', currency: 'EUR' },
    ]);
  });

  describe('imports a manually mapped CSV like the old CSVImporterV2', () => {
    it.each(Object.keys(MAPPED_CASES))('manual.csv mapped %s', async (name) => {
      // given
      const rows = trimmedRows(parseCsv(readCsvResource('manual.csv')));

      // when
      const result = await importMappedCsv(rows, MAPPED_CASES[name]!, noProgress);

      // then
      expect({ result, wallet: await dumpWallet() }).toEqual(golden[`manual.csv#${name}`]);
    });

    it('lists the rows that failed (1-based, header = row 1)', async () => {
      const rows = trimmedRows(parseCsv(readCsvResource('manual.csv')));
      const result = await importMappedCsv(rows, MAPPED_CASES.monthFirst!, noProgress);
      expect(result.failedRows.map((it) => it.index)).toEqual([3, 5, 6, 7, 8]);
      expect(result.failedRows[0]?.content).toEqual(rows[2]?.values);
    });
  });

  it('app exports list the rows that failed (Kotlin never did)', async () => {
    const csv = readCsvResource('original-app-v1.csv');
    const result = await importSourceCsv(csv, sourceMapping(ImportType.ORIGINAL_APP, csv.split('\n')[0]!), noProgress);
    expect(result.rowsFound - result.transactionsImported).toBe(4);
    // 10: a transfer to the same account (bank = Bank), which the repository rules don't store
    expect(result.failedRows.map((it) => it.index)).toEqual([6, 7, 10, 11]);
  });

  it('a Fern CSV keeps its transaction ids; importing it again skips those rows as duplicates', async () => {
    const csv = readCsvResource('original-app-v2.csv');
    const mapping = sourceMapping(ImportType.ORIGINAL_APP, csv.split('\n')[0] ?? null);
    await importSourceCsv(csv, mapping, noProgress);
    const ids = (await queryAll<{ id: string }>('SELECT id FROM transactions')).map((it) => it.id);
    expect(ids).toEqual(
      expect.arrayContaining(['1b2c3d4e-0000-0000-0000-000000000001', '1b2c3d4e-0000-0000-0000-000000000002']),
    );
    const before = (await dumpWallet()) as { transactions: unknown[] };

    const again = await importSourceCsv(csv, mapping, noProgress);
    expect((again.duplicateRows ?? []).map((it) => it.index)).toEqual([2, 3]);
    expect(again.failedRows).toEqual([]);
    // the 4 rows without an id can't be told apart from new ones: they are imported again
    expect(again.transactionsImported).toBe(4);
    expect((await dumpWallet()).transactions).toHaveLength(before.transactions.length + 4);
  });

  it('an app export saved with tabs or semicolons imports like the comma one', async () => {
    const csv = readCsvResource('ktw-money-manager.csv');
    await importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), noProgress);
    const commas = await dumpWallet();
    for (const separator of ['\t', ';']) {
      closeInMemoryDatabase();
      await freshWallet();
      const rows = parseCsv(csv).map((values) => values.join(separator));
      const result = await importSourceCsv(
        rows.join('\n'),
        sourceMapping(ImportType.KTW_MONEY_MANAGER, null),
        noProgress,
      );
      expect(result.failedRows).toEqual([]);
      expect(await dumpWallet()).toEqual(commas);
    }
  });

  it('a row repeated within the file (same id) is imported once', async () => {
    const header = readCsvResource('original-app-v2.csv').split('\n')[0];
    const row = readCsvResource('original-app-v2.csv').split('\n')[1];
    const result = await importSourceCsv(
      `${header}\n${row}\n${row}\n`,
      sourceMapping(ImportType.ORIGINAL_APP, header ?? null),
      noProgress,
    );
    expect([result.transactionsImported, (result.duplicateRows ?? []).map((it) => it.index)]).toEqual([1, [3]]);
  });

  it('reports progress: mapping is the first half (per row), saving the second (per chunk of 200 rows)', async () => {
    const progress: number[] = [];
    const csv = readCsvResource('ktw-money-manager.csv');
    await importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), (p) => progress.push(p));
    expect(progress).toEqual([0, 1 / 6, 2 / 6, 0.5]);
  });

  it('a date no pattern parses fails the row (Kotlin dated it one year before now)', async () => {
    const csv = 'Date,Type,Category,Amount,Currency,Note,Wallet\nyesterday-ish,Expense,Food,1,USD,,Cash\n';
    const result = await importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), noProgress);
    expect(result.failedRows.map((it) => it.index)).toEqual([2]);
    expect(await queryAll('SELECT dateTime FROM transactions')).toEqual([]);
  });

  it('an amount that is no decimal (NaN) fails the whole import before any transaction is saved', async () => {
    const csv =
      'Date,Type,Category,Amount,Currency,Note,Wallet\n15/01/2023 14:30,Expense,Food,2,USD,,Cash\n15/01/2023 14:30,Expense,Food,NaN,USD,,Cash\n';
    await expect(importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), noProgress)).rejects.toThrow();
    expect(await queryAll('SELECT * FROM transactions')).toEqual([]);
  });

  describe('importing a picked file', () => {
    it('reads an app CSV as UTF-16', async () => {
      const uri = tempFile('export.csv', encodeUtf16(readCsvResource('original-app-v1.csv')));
      const result = await importFile(uri, ImportType.ORIGINAL_APP, noProgress);
      expect({ result, wallet: await dumpWallet() }).toEqual(golden['original-app-v1.csv']);
    });

    it('reads other apps as UTF-8 and normalizes Wallet by BudgetBakers', async () => {
      const uri = tempFile('records.CSV', readCsvResource('wallet-budgetbakers.csv'));
      const result = await importFile(uri, ImportType.WALLET_BY_BUDGET_BAKERS, noProgress);
      expect({ result, wallet: await dumpWallet() }).toEqual(golden['wallet-budgetbakers.csv']);
    });

    it('an empty, blank or missing file imports nothing', async () => {
      expect(await importCsvFile(tempFile('a.csv', ''), ImportType.SPENDEE, noProgress)).toEqual(EMPTY_IMPORT_RESULT);
      expect(await importCsvFile(tempFile('b.csv', ' \n '), ImportType.SPENDEE, noProgress)).toEqual(
        EMPTY_IMPORT_RESULT,
      );
      expect(await importCsvFile('file:///nope/missing.csv', ImportType.SPENDEE, noProgress)).toEqual(
        EMPTY_IMPORT_RESULT,
      );
    });

    it('a CSV that fails to parse fails the import (the screen says so) and imports nothing', async () => {
      const uri = tempFile('broken.csv', 'Date,Type\n"unterminated,Expense\n');
      await expect(importCsvFile(uri, ImportType.KTW_MONEY_MANAGER, noProgress)).rejects.toThrow();
      expect(await queryAll('SELECT id FROM transactions')).toEqual([]);
    });

    it('a file that is not a valid backup fails the import (it read as "0 imported")', async () => {
      await expect(importFile(tempFile('notes.txt', 'hello'), ImportType.ORIGINAL_APP, noProgress)).rejects.toThrow();
    });

    it('any other file is a backup (zip)', async () => {
      const zip = path.resolve(CSV_RESOURCES, '../backups/android/450-150.zip');
      const result = await importFile(`file://${zip}`, ImportType.ORIGINAL_APP, noProgress);
      expect(result.transactionsImported).toBeGreaterThan(0);
      expect(result.rowsFound).toBe(result.transactionsImported);
      expect((await queryAll('SELECT id FROM transactions')).length).toBeGreaterThanOrEqual(
        result.transactionsImported,
      );
    });
  });
});
