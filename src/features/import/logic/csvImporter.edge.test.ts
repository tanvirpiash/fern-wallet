/**
 * CSV import edge cases: empty files, BOMs, delimiters, quoting, short rows, transfers, duplicates, atomicity,
 * size. The sample-file characterization lives in `csvImporter.test.ts`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { File, Paths } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { freshWallet, useFixedClock } from '../../../../test/csvImportFixture';
import { INITIAL_MAPPINGS, type ColumnMapping, type ColumnMappings } from './columnMapping';
import { importMappedCsv, importSourceCsv } from './csvImporter';
import { continueImport, filePicked, useCsvImport } from './csvImportStore';
import { importCsvFile, readTextFile } from './importFile';
import { ImportType } from './importType';
import { sourceMapping } from './sourceMappings';

const noProgress = (): void => undefined;

function tempFile(name: string, bytes: Uint8Array | string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fern-csv-edge-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, bytes);
  return `file://${file}`;
}

function mapped<M>(mapping: ColumnMapping<M>, index: number, metadata: M = mapping.metadata): ColumnMapping<M> {
  return { ...mapping, index, name: `col${index}`, metadata };
}

/** Date, Account, Type, Amount, To Account, To Amount, Category, Title */
const MAPPINGS: ColumnMappings = {
  ...INITIAL_MAPPINGS,
  date: mapped(INITIAL_MAPPINGS.date, 0),
  account: mapped(INITIAL_MAPPINGS.account, 1),
  type: mapped(INITIAL_MAPPINGS.type, 2),
  amount: mapped(INITIAL_MAPPINGS.amount, 3),
  toAccount: mapped(INITIAL_MAPPINGS.toAccount, 4),
  toAmount: mapped(INITIAL_MAPPINGS.toAmount, 5),
  category: mapped(INITIAL_MAPPINGS.category, 6),
  title: mapped(INITIAL_MAPPINGS.title, 7),
};

const rows = (...lines: string[][]) => lines.map((values) => ({ values }));
const HEADER = ['Date', 'Account', 'Type', 'Amount', 'To', 'To amount', 'Category', 'Title'];

interface TrnRow {
  type: string;
  amount: number;
  toAmount: number | null;
  title: string | null;
  account: string;
  toAccount: string | null;
}

const transactions = () =>
  queryAll<TrnRow>(
    `SELECT t.type, t.amount, t.toAmount, t.title, a.name AS account, b.name AS toAccount FROM transactions t
     JOIN accounts a ON a.id = t.accountId LEFT JOIN accounts b ON b.id = t.toAccountId ORDER BY t.amount`,
  );
const accountNames = async () => (await queryAll<{ name: string }>('SELECT name FROM accounts')).map((it) => it.name);

describe('CSV import edge cases', () => {
  beforeEach(async () => {
    useFixedClock();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await freshWallet();
    useCsvImport.setState({ status: { _tag: 'Idle' }, csv: null, columns: null, mappings: INITIAL_MAPPINGS });
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('header only / no rows: nothing imported, nothing created', async () => {
    expect(await importMappedCsv(rows(HEADER), MAPPINGS, noProgress)).toMatchObject({
      rowsFound: 0,
      transactionsImported: 0,
      accountsImported: 0,
    });
    expect(await importMappedCsv([], MAPPINGS, noProgress)).toMatchObject({ rowsFound: 0 });
    const csv = 'Date,Type,Category,Amount,Currency,Note,Wallet\n';
    const source = await importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), noProgress);
    expect(source).toMatchObject({ rowsFound: 0, transactionsImported: 0 });
    expect(await transactions()).toEqual([]);
  });

  it("the file picker's copy in the cache folder is deleted once read; other files are kept", async () => {
    const picked = (name: string) => {
      const file = new File(Paths.cache, 'DocumentPicker', name);
      file.create({ intermediates: true, overwrite: true });
      file.write('Date,Account,Type,Amount\n15/01/2023 10:00,Cash,Expense,1\n');
      return file;
    };
    const forScreen = picked('a.csv');
    await filePicked(forScreen.uri);
    expect(useCsvImport.getState().csv).toHaveLength(2);
    expect(forScreen.exists).toBe(false);

    const forImport = picked('b.csv');
    await importCsvFile(forImport.uri, ImportType.KTW_MONEY_MANAGER, noProgress);
    expect(forImport.exists).toBe(false);

    const outside = new File(Paths.document, 'mine.csv');
    outside.create({ overwrite: true });
    await filePicked(outside.uri);
    expect(outside.exists).toBe(true);
  });

  it('a UTF-8 BOM is not part of the first column name (also without TextDecoder, like Hermes)', async () => {
    const uri = tempFile('bom.csv', new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('Date,Amount\n')]));
    expect(await readTextFile(uri, 'UTF-8')).toBe('Date,Amount\n');
    vi.stubGlobal('TextDecoder', undefined);
    expect(await readTextFile(uri, 'UTF-8')).toBe('Date,Amount\n');
  });

  it('a file with a UTF-16 BOM is read as UTF-16 when UTF-8 is asked for (the manual import of a Fern export)', async () => {
    const utf16be = new Uint8Array([0xfe, 0xff, 0, 0x44, 0, 0x61, 0, 0x74, 0, 0x65, 0, 0x0a]);
    const utf16le = new Uint8Array([0xff, 0xfe, 0x44, 0, 0x61, 0, 0x74, 0, 0x65, 0, 0x0a, 0]);
    expect(await readTextFile(tempFile('be.csv', utf16be), 'UTF-8')).toBe('Date\n');
    expect(await readTextFile(tempFile('le.csv', utf16le), 'UTF-8')).toBe('Date\n');
  });

  it('a ;-separated file with decimal commas is read as columns (amounts keep their decimals)', async () => {
    const uri = tempFile('semi.csv', 'Date;Account;Type;Amount\n15/01/2023 10:00;Cash;Expense;12,50\n');
    await filePicked(uri);
    const { csv } = useCsvImport.getState();
    expect(csv!.map((it) => it.values)).toEqual([
      ['Date', 'Account', 'Type', 'Amount'],
      ['15/01/2023 10:00', 'Cash', 'Expense', '12 50'],
    ]);
    const result = await importMappedCsv(csv!, { ...MAPPINGS, toAccount: INITIAL_MAPPINGS.toAccount }, noProgress);
    expect(result.transactionsImported).toBe(1);
    expect((await transactions())[0]!.amount).toBe(12.5);
  });

  it('quoted values with commas, quotes and new lines stay one value', async () => {
    const uri = tempFile(
      'quoted.csv',
      'Date,Account,Type,Amount,To,To amount,Category,Title\r\n' +
        '15/01/2023 10:00,Cash,Expense,"1,234.50",,,Food,"Lunch, ""big""\r\nsecond line"\r\n',
    );
    await filePicked(uri);
    const { csv } = useCsvImport.getState();
    expect(csv).toHaveLength(2);
    await importMappedCsv(csv!, MAPPINGS, noProgress);
    expect(await transactions()).toMatchObject([{ amount: 1234.5, title: 'Lunch, "big"\nsecond line' }]);
  });

  it('short rows (missing columns) fail only themselves; unmapped columns are ignored', async () => {
    const result = await importMappedCsv(
      rows(
        [...HEADER, 'Extra'],
        ['15/01/2023 10:00', 'Cash', 'Expense', '5', '', '', 'Food', 'ok', 'ignored'],
        ['15/01/2023 10:00', 'Cash'],
      ),
      MAPPINGS,
      noProgress,
    );
    expect(result.transactionsImported).toBe(1);
    expect(result.failedRows.map((it) => it.index)).toEqual([3]);
  });

  it('a transfer takes the sent amount from Amount and the received one from To Amount', async () => {
    await importMappedCsv(
      rows(HEADER, ['16/01/2023 09:30', 'Bank', 'Transfer', '100', 'Savings', '85.5', '', 'Move']),
      MAPPINGS,
      noProgress,
    );
    expect(await transactions()).toMatchObject([
      { type: 'TRANSFER', amount: 100, toAmount: 85.5, account: 'Bank', toAccount: 'Savings' },
    ]);
  });

  it('a transfer without a To Amount column (optional) imports with the same amount on both sides', async () => {
    const result = await importMappedCsv(
      rows(HEADER, ['16/01/2023 09:30', 'Bank', 'Transfer', '100', 'Savings', '', '', 'Move']),
      { ...MAPPINGS, toAmount: INITIAL_MAPPINGS.toAmount },
      noProgress,
    );
    expect(result.failedRows).toEqual([]);
    expect(await transactions()).toMatchObject([{ type: 'TRANSFER', amount: 100, toAmount: 100 }]);
  });

  it('a transfer whose Amount is 0 (app export: "Transfer Amount" elsewhere) uses To Amount', async () => {
    await importMappedCsv(
      rows(HEADER, ['16/01/2023 09:30', 'Bank', 'Transfer', '0.00', 'Savings', '85.5', '', 'Move']),
      MAPPINGS,
      noProgress,
    );
    expect(await transactions()).toMatchObject([{ type: 'TRANSFER', amount: 85.5, toAmount: 85.5 }]);
  });

  it('duplicate rows import as two transactions (no de-duplication)', async () => {
    const row = ['15/01/2023 10:00', 'Cash', 'Expense', '5', '', '', 'Food', 'Same'];
    expect((await importMappedCsv(rows(HEADER, row, row), MAPPINGS, noProgress)).transactionsImported).toBe(2);
  });

  it('accounts / categories match by name ignoring case; whitespace-padded names are trimmed', async () => {
    await importMappedCsv(
      rows(
        HEADER,
        ['15/01/2023 10:00', 'CASH', 'Expense', '1', '', '', 'food', ''],
        ['15/01/2023 10:00', '  New  ', 'Expense', '2', '', '', '', ''],
        ['15/01/2023 10:00', 'new', 'Expense', '3', '', '', '', ''],
      ),
      MAPPINGS,
      noProgress,
    );
    expect((await accountNames()).sort()).toEqual(['Cash', 'New']);
    expect(await queryAll('SELECT name FROM categories')).toEqual([{ name: 'Food' }]);
  });

  it('a failure part way leaves nothing behind (no new accounts / categories / transactions)', async () => {
    const csv =
      'Date,Type,Category,Amount,Currency,Note,Wallet\n' +
      '15/01/2023 14:30,Expense,Brand new,2,USD,,New wallet\n' +
      '15/01/2023 14:30,Expense,Food,NaN,USD,,Cash\n';
    await expect(importSourceCsv(csv, sourceMapping(ImportType.KTW_MONEY_MANAGER, null), noProgress)).rejects.toThrow();
    expect(await accountNames()).toEqual(['Cash']);
    expect(await queryAll('SELECT name FROM categories')).toEqual([{ name: 'Food' }]);
    expect(await transactions()).toEqual([]);
  });

  it('a failing manual import ends on a result instead of spinning forever', async () => {
    useCsvImport.setState({
      csv: rows(HEADER, ['15/01/2023 10:00', 'Cash', 'Expense', '9'.repeat(400), '', '', '', '']),
      mappings: MAPPINGS,
    });
    await continueImport().catch(() => undefined);
    expect(useCsvImport.getState().status).toMatchObject({ _tag: 'Result', importResult: { transactionsImported: 0 } });
  });

  it('a second Continue while the import runs does nothing (rows are not imported twice)', async () => {
    useCsvImport.setState({
      csv: rows(HEADER, ['15/01/2023 10:00', 'Cash', 'Expense', '5', '', '', 'Food', 'Once']),
      mappings: MAPPINGS,
    });
    await Promise.all([continueImport(), continueImport()]);
    expect(await transactions()).toHaveLength(1);
    expect(useCsvImport.getState().status).toMatchObject({ _tag: 'Result', importResult: { transactionsImported: 1 } });
  });

  it('imports 20 000 rows in reasonable time (one write transaction)', async () => {
    const lines = Array.from({ length: 20_000 }, (_, i) => [
      '15/01/2023 10:00',
      i % 2 === 0 ? 'Cash' : 'Bank',
      i % 3 === 0 ? 'Income' : 'Expense',
      String(i + 1),
      '',
      '',
      `Category ${i % 20}`,
      `Row ${i}`,
    ]);
    const started = Date.now();
    const result = await importMappedCsv(rows(HEADER, ...lines), MAPPINGS, noProgress);
    expect(result.transactionsImported).toBe(20_000);
    // ~10 s on a laptop under vitest (most of it: date patterns tried by throwing, see the report)
    expect(Date.now() - started).toBeLessThan(45_000);
  }, 120_000);

  it('an app CSV export file (UTF-16) imports its transfers', async () => {
    const csv =
      'Date,Title,Category,Account,Amount,Currency,Type,Transfer Amount,Transfer Currency,To Account,Receive Amount,Receive Currency,Description,Due Date,ID\n' +
      '2023-01-16T09:30:00,Move,,Cash,0.00,USD,TRANSFER,100.00,USD,Savings,85.50,EUR,,,\n';
    const bytes = new Uint8Array(2 + csv.length * 2);
    bytes[0] = 0xfe;
    bytes[1] = 0xff;
    for (let i = 0; i < csv.length; i++) bytes[3 + i * 2] = csv.charCodeAt(i);
    const result = await importCsvFile(tempFile('export.csv', bytes), ImportType.ORIGINAL_APP, noProgress);
    expect(result.transactionsImported).toBe(1);
    expect(await transactions()).toMatchObject([
      { type: 'TRANSFER', amount: 100, toAmount: 85.5, toAccount: 'Savings' },
    ]);
  });
});
