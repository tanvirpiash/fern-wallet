/** CSV export edge cases: special characters, left-out rows, export → CSV import round trip. */
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCsv } from '@fern/core/csv/opencsv';
import { queryAll } from '@fern/core/db/database';
import { findAll as findAllAccounts, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { saveMany as saveCategories } from '@fern/features/categories/data/categories';
import { importFile } from '@fern/features/import/logic/importFile';
import { ImportType } from '@fern/features/import/logic/importType';
import { saveMany as saveSettings, Theme } from '@fern/features/settings/data/settings';
import {
  saveMany as saveTransactions,
  TransactionType,
  type Transaction,
} from '@fern/features/transactions/data/transactions';
import { tempFile, uuid } from '../../../../test/backupGolden';
import { useFixedClock } from '../../../../test/csvImportFixture';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { exportCsv } from './csvExport';
import { encodeUtf16 } from './textEncoding';

const trn = (n: number, overrides: Partial<Transaction>): Transaction => ({
  accountId: uuid('a', 1),
  type: TransactionType.EXPENSE,
  amount: 1,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: Instant.parse('2024-03-01T10:00:00Z'),
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: null,
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id: uuid('e', n),
  ...overrides,
});

const account = (n: number, name: string, currency: string, isDeleted = false) => ({
  name,
  currency,
  color: 0,
  icon: null,
  orderNum: n,
  includeInBalance: true,
  isSynced: false,
  isDeleted,
  id: uuid('a', n),
});

async function freshDb(): Promise<void> {
  await openInMemoryDatabase();
  await saveSettings([
    {
      theme: Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: uuid('5', 1),
    },
  ]);
}

describe('CSV export edge cases', () => {
  beforeEach(async () => {
    useFixedClock();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await freshDb();
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('special characters survive; deleted rows and rows of deleted accounts are left out; it imports back', async () => {
    await saveAccounts([
      account(1, 'Cash, "main"', 'USD'),
      account(2, 'Savings €', 'EUR'),
      account(3, 'Gone', 'USD', true),
    ]);
    await saveCategories([
      { name: 'Food; drinks', color: 0, icon: null, orderNum: 0, isSynced: false, isDeleted: false, id: uuid('c', 1) },
    ]);
    const title = 'Lunch, "big" 🍔\nwith = and ; and \t tab';
    await saveTransactions([
      trn(1, { title, description: 'שלום, world', categoryId: uuid('c', 1), amount: 12.5 }),
      trn(2, {
        type: TransactionType.TRANSFER,
        toAccountId: uuid('a', 2),
        amount: 100,
        toAmount: 92.25,
        title: 'Move',
      }),
      trn(3, { title: 'deleted row', isDeleted: true }),
      trn(4, { title: 'of a deleted account', accountId: uuid('a', 3) }),
    ]);

    const csv = await exportCsv(undefined, ZoneOffset.UTC);
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(3);
    expect(csv).not.toContain('deleted');
    const exported = rows.find((r) => r[1] === title)!;
    expect([exported[2], exported[3], exported[4], exported[12]]).toEqual([
      'Food; drinks',
      'Cash, "main"',
      '12.50',
      'שלום, world',
    ]);

    // the export imports back (app CSV, UTF-16) into a fresh wallet with the same values
    closeInMemoryDatabase();
    await freshDb();
    const result = await importFile(tempFile('export.csv', encodeUtf16(csv)), ImportType.ORIGINAL_APP, () => undefined);
    expect(result.transactionsImported).toBe(2);
    const imported = await queryAll('SELECT title, amount, toAmount, type FROM transactions ORDER BY amount');
    expect(imported).toEqual([
      { title, amount: 12.5, toAmount: null, type: 'EXPENSE' },
      { title: 'Move', amount: 100, toAmount: 92.25, type: 'TRANSFER' },
    ]);
    expect((await findAllAccounts()).map((it) => [it.name, it.currency])).toEqual([
      ['Cash, "main"', 'USD'],
      ['Savings €', 'EUR'],
    ]);
  });

  it('backslashes are dropped from exported values (Kotlin format: escapeCsv, then every \\ removed)', async () => {
    await saveAccounts([account(1, 'Cash', 'USD')]);
    await saveTransactions([trn(1, { title: 'C:\\temp\\file' })]);
    expect(parseCsv(await exportCsv(undefined, ZoneOffset.UTC))[1]![1]).toBe('C:tempfile');
  });
});
