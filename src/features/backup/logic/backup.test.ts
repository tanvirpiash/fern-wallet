import { Instant } from '@js-joda/core';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseCsv } from '@fern/core/csv/opencsv';
import { saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { saveMany as saveCategories } from '@fern/features/categories/data/categories';
import { TransactionType, type Transaction } from '@fern/features/transactions/data/transactions';
import { resource, tempFile, utf16be, uuid } from '../../../../test/backupGolden';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { importBackup, importBackupJson } from './backup';
import { isAlreadyUpToDate } from './importResult';
import { BackupFormatError, decodeBackupJson, encodeBackupJson, normalizeUuid } from './backupFormat';
import { CSV_COLUMNS, exportCsv, formatCsvNumber } from './csvExport';
import { decodeBackupText, encodeUtf16 } from './textEncoding';

describe('backup format', () => {
  it('leaves out properties equal to their default, always writes ids', () => {
    const data = decodeBackupJson('{"categories":[{"name":"Food","color":1,"id":"1-2-3-4-5"}]}');
    expect(data.categories).toEqual([
      {
        name: 'Food',
        color: 1,
        icon: null,
        orderNum: 0,
        isSynced: false,
        isDeleted: false,
        id: '00000001-0002-0003-0004-000000000005',
      },
    ]);
    expect(encodeBackupJson(data)).toBe(
      '{"categories":[{"name":"Food","color":1,"id":"00000001-0002-0003-0004-000000000005"}]}',
    );
  });

  it('gives a backup row without an id a new random UUID', () => {
    const [category] = decodeBackupJson('{"categories":[{"name":"Food","color":1}]}').categories;
    expect(category!.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it('prints doubles like Kotlin', () => {
    const json = encodeBackupJson({
      ...decodeBackupJson('{}'),
      budgets: [1, 1e21, 1.5e-4, 12345678.9, 0.1].map((amount, i) => ({
        name: 'b',
        amount,
        categoryIdsSerialized: null,
        accountIdsSerialized: null,
        isSynced: false,
        isDeleted: false,
        orderId: 0,
        id: uuid('b', i),
      })),
    });
    expect(json.match(/"amount":[^,]+/g)).toEqual([
      '"amount":1.0',
      '"amount":1.0E21',
      '"amount":1.5E-4',
      '"amount":1.23456789E7',
      '"amount":0.1',
    ]);
  });

  it('rejects invalid backups', () => {
    expect(() => decodeBackupJson('{"accounts":[{"color":1}]}')).toThrow(BackupFormatError);
    expect(() => decodeBackupJson('nope')).toThrow(BackupFormatError);
    expect(() => normalizeUuid('1-2-3-4')).toThrow(BackupFormatError);
  });
});

describe('backup text encoding', () => {
  it('reads UTF-16 BE / LE (BOM), BE without BOM and UTF-8; joins lines with \\n', () => {
    const text = '{"a":"é"}\r\n';
    expect(decodeBackupText(encodeUtf16(text))).toBe('{"a":"é"}\n');
    expect(decodeBackupText(utf16be(text, false))).toBe('{"a":"é"}\n');
    expect(decodeBackupText(new Uint8Array([0xff, 0xfe, 0x7b, 0, 0x7d, 0]))).toBe('{}\n');
    expect(decodeBackupText(new TextEncoder().encode(text))).toBe('{"a":"é"}\n');
    expect(decodeBackupText(new Uint8Array([0xef, 0xbb, 0xbf, 0x7b, 0x7d]))).toBe('{}\n');
    expect(decodeBackupText(new Uint8Array())).toBe('');
  });
});

describe('backup import / export', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('imports the Ivy Wallet 450 (150) backup (zip and json)', async () => {
    const zip = await importBackup(tempFile('450-150.zip', resource('backups/android/450-150.zip')));
    expect(zip.failedRows).toEqual([]);
    expect(zip.accountsImported).toBeGreaterThan(0);
    expect(zip.categoriesImported).toBeGreaterThan(0);
    expect(zip.transactionsImported).toBeGreaterThan(0);
    // the same data as JSON: nothing new
    const json = await importBackup(tempFile('450-150.json', resource('backups/android/450-150.json')));
    expect(json).toMatchObject({
      rowsFound: 0,
      transactionsImported: 0,
      accountsImported: 0,
      categoriesImported: 0,
      failedRows: [],
    });
    expect(isAlreadyUpToDate(json)).toBe(true);
  });

  it('returns zero counts for a missing or invalid file and throws from importBackupJson', async () => {
    const empty = { rowsFound: 0, transactionsImported: 0, accountsImported: 0, categoriesImported: 0, failedRows: [] };
    expect(await importBackup('file:///nowhere/backup.zip')).toEqual(empty);
    await expect(importBackupJson('{')).rejects.toThrow(BackupFormatError);
  });
});

describe('CSV export', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('formats 2-decimal currencies like DecimalFormat("#,##0.00") (HALF_EVEN)', () => {
    expect([0, 0.005, 0.015, 2.675, 1234567.891, 999.995, 1e21, -1.5].map((it) => formatCsvNumber(it, 'USD'))).toEqual([
      '0.00',
      '0.00',
      '0.02',
      '2.68',
      '1,234,567.89',
      '1,000.00',
      '1,000,000,000,000,000,000,000.00',
      '-1.50',
    ]);
  });

  it('formats each currency with its own decimals (user decision 2026-10-25; Kotlin wrote 2 for every currency)', () => {
    // fiat: exactly its ISO decimals (HALF_EVEN); crypto: up to 18, trailing zeros dropped
    expect(
      [
        [1500, 'JPY'],
        [1234.5, 'JPY'],
        [1235.5, 'JPY'],
        [0, 'JPY'],
        [1.234, 'KWD'],
        [1.2345, 'KWD'],
        [1234.5, 'KWD'],
        [0, 'KWD'],
        [0.00012345, 'BTC'],
        [1234.5, 'BTC'],
        [1500, 'BTC'],
        [0, 'BTC'],
        [1e-18, 'ETH'],
        [12.5, ' eur '],
        [12.5, 'XYZ'],
      ].map(([value, code]) => formatCsvNumber(value as number, code as string)),
    ).toEqual([
      '1,500',
      '1,234',
      '1,236',
      '0',
      '1.234',
      '1.234',
      '1,234.500',
      '0.000',
      '0.00012345',
      '1,234.5',
      '1,500',
      '0',
      '0.000000000000000001',
      '12.50',
      '12.50',
    ]);
  });

  // Kotlin ExportCsvUseCasePropertyTest: every row parses back with the expected number of columns
  it('property: one row per transaction, each with every column', async () => {
    await saveAccounts(
      [1, 2].map((n) => ({
        name: `Account ${n}`,
        currency: n === 1 ? 'USD' : null,
        color: 0,
        icon: null,
        orderNum: n,
        includeInBalance: true,
        isSynced: false,
        isDeleted: false,
        id: uuid('a', n),
      })),
    );
    await saveCategories([
      { name: 'Food, "x"', color: 0, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: uuid('c', 1) },
    ]);
    const text = fc.option(fc.string({ unit: fc.constantFrom('a', ',', '"', '\n', '\r', '\\', ' ', 'é') }));
    const trn = fc.record({
      type: fc.constantFrom(TransactionType.INCOME, TransactionType.EXPENSE, TransactionType.TRANSFER),
      amount: fc.double({ min: 0.01, max: 1e12, noNaN: true }),
      title: text,
      description: text,
      settled: fc.boolean(),
      category: fc.boolean(),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(trn, { maxLength: 20 }), async (items) => {
        const trns: Transaction[] = items.map((it, i) => ({
          accountId: uuid('a', 1),
          type: it.type,
          amount: it.amount,
          toAccountId: it.type === TransactionType.TRANSFER ? uuid('a', 2) : null,
          toAmount: null,
          title: it.title,
          description: it.description,
          dateTime: it.settled ? Instant.ofEpochMilli(1700000000000 + i) : null,
          categoryId: it.category ? uuid('c', 1) : null,
          dueDate: it.settled ? null : Instant.ofEpochMilli(1800000000000),
          recurringRuleId: null,
          paidForDateTime: null,
          attachmentUrl: null,
          loanId: null,
          loanRecordId: null,
          isSynced: false,
          isDeleted: false,
          id: uuid('e', i),
        }));
        const rows = parseCsv(await exportCsv(trns));
        expect(rows).toHaveLength(trns.length + 1);
        for (const row of rows) expect(row).toHaveLength(CSV_COLUMNS.length);
      }),
      { numRuns: 50 },
    );
  });
});
