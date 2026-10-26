/**
 * CSV export → Fern import round trips (user decisions 2026-10-25): amounts with each currency's own decimals (JPY 0,
 * KWD 3, crypto up to 18) and the fall-back hour of a DST change written with its UTC offset come back exactly
 * through both importers: "Import from another app" (Fern CSV, `importFile`) and the manual column mapping
 * (`filePicked` + `importMappedCsv`).
 */
import { Instant, ZoneId } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCsv } from '@fern/core/csv/opencsv';
import { queryAll } from '@fern/core/db/database';
import { resetClock, setClock } from '@fern/core/time/clock';
import { saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { INITIAL_MAPPINGS, type ColumnMapping, type ColumnMappings } from '@fern/features/import/logic/columnMapping';
import { importMappedCsv } from '@fern/features/import/logic/csvImporter';
import { filePicked, useCsvImport } from '@fern/features/import/logic/csvImportStore';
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

const AT = Instant.parse('2024-03-01T10:00:00Z');

const trn = (n: number, overrides: Partial<Transaction>): Transaction => ({
  accountId: uuid('a', 1),
  type: TransactionType.EXPENSE,
  amount: 1,
  toAccountId: null,
  toAmount: null,
  title: `t${n}`,
  description: null,
  dateTime: AT,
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

const account = (n: number, name: string, currency: string) => ({
  name,
  currency,
  color: 0,
  icon: null,
  orderNum: n,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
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

const mapped = <M>(mapping: ColumnMapping<M>, index: number): ColumnMapping<M> => ({
  ...mapping,
  index,
  name: `col${index}`,
});

/** The Fern export's columns in the manual mapping (Amount = col 4; a transfer's 0 there falls back to To Amount). */
const FERN_EXPORT_MAPPINGS: ColumnMappings = {
  ...INITIAL_MAPPINGS,
  date: mapped(INITIAL_MAPPINGS.date, 0),
  title: mapped(INITIAL_MAPPINGS.title, 1),
  category: mapped(INITIAL_MAPPINGS.category, 2),
  account: mapped(INITIAL_MAPPINGS.account, 3),
  amount: mapped(INITIAL_MAPPINGS.amount, 4),
  accountCurrency: mapped(INITIAL_MAPPINGS.accountCurrency, 5),
  type: mapped(INITIAL_MAPPINGS.type, 6),
  toAccount: mapped(INITIAL_MAPPINGS.toAccount, 9),
  toAmount: mapped(INITIAL_MAPPINGS.toAmount, 10),
  toAccountCurrency: mapped(INITIAL_MAPPINGS.toAccountCurrency, 11),
  description: mapped(INITIAL_MAPPINGS.description, 12),
};

interface Imported {
  title: string;
  type: string;
  account: string;
  currency: string;
  amount: number;
  toAmount: number | null;
  toCurrency: string | null;
  dateTime: number | null;
  dueDate: number | null;
}

const imported = () =>
  queryAll<Imported>(
    `SELECT t.title, t.type, a.name AS account, a.currency, t.amount, t.toAmount, b.currency AS toCurrency,
            t.dateTime, t.dueDate
     FROM transactions t JOIN accounts a ON a.id = t.accountId LEFT JOIN accounts b ON b.id = t.toAccountId
     ORDER BY t.title`,
  );

/** Imports `csv` (as the UTF-16 file the app writes) with "Import from another app" → the original app's entry. */
async function importAsApp(csv: string): Promise<void> {
  const result = await importFile(
    tempFile('fern-export.csv', encodeUtf16(csv)),
    ImportType.ORIGINAL_APP,
    () => undefined,
  );
  expect(result.failedRows).toEqual([]);
}

/** Imports `csv` (as the UTF-16 file the app writes) with the manual column mapping; `failed` rows may fail. */
async function importManually(csv: string, failed = 0): Promise<void> {
  useCsvImport.setState({ status: { _tag: 'Idle' }, csv: null, columns: null, mappings: INITIAL_MAPPINGS });
  await filePicked(tempFile('fern-export-manual.csv', encodeUtf16(csv)));
  const rows = useCsvImport.getState().csv;
  expect(rows?.[0]?.values[0]).toBe('Date');
  const result = await importMappedCsv(rows!, FERN_EXPORT_MAPPINGS, () => undefined);
  expect(result.failedRows).toHaveLength(failed);
}

describe('CSV export round trips', () => {
  beforeEach(async () => {
    useFixedClock();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await freshDb();
  });
  afterEach(() => {
    closeInMemoryDatabase();
    resetClock();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('amounts in each currency’s own decimals (USD, JPY, KWD, BTC)', () => {
    beforeEach(async () => {
      await saveAccounts([
        account(1, 'Dollars', 'USD'),
        account(2, 'Yen', 'JPY'),
        account(3, 'Dinar', 'KWD'),
        account(4, 'Bitcoin', 'BTC'),
      ]);
      await saveTransactions([
        trn(1, { amount: 12.34 }),
        trn(2, { accountId: uuid('a', 2), amount: 1500 }),
        trn(3, { accountId: uuid('a', 2), type: TransactionType.INCOME, amount: 1234567 }),
        trn(4, { accountId: uuid('a', 3), amount: 1.234 }),
        trn(5, { accountId: uuid('a', 3), type: TransactionType.INCOME, amount: 1234.5 }),
        trn(6, { accountId: uuid('a', 4), amount: 0.00012345 }),
        trn(7, { accountId: uuid('a', 4), type: TransactionType.INCOME, amount: 1234.5 }),
        trn(8, {
          accountId: uuid('a', 2),
          type: TransactionType.TRANSFER,
          amount: 1500,
          toAccountId: uuid('a', 3),
          toAmount: 4.567,
        }),
        trn(9, { type: TransactionType.TRANSFER, amount: 100, toAccountId: uuid('a', 4), toAmount: 0.0015 }),
      ]);
    });

    it('the export writes each currency’s decimals', async () => {
      const rows = parseCsv(await exportCsv(undefined, ZoneId.of('UTC')));
      // title → Amount, Currency, Transfer Amount, Transfer Currency, Receive Amount, Receive Currency
      const amounts = Object.fromEntries(rows.slice(1).map((r) => [r[1], [r[4], r[5], r[7], r[8], r[10], r[11]]]));
      expect(amounts).toEqual({
        t1: ['12.34', 'USD', '', '', '', ''],
        t2: ['1,500', 'JPY', '', '', '', ''],
        t3: ['1,234,567', 'JPY', '', '', '', ''],
        t4: ['1.234', 'KWD', '', '', '', ''],
        t5: ['1,234.500', 'KWD', '', '', '', ''],
        t6: ['0.00012345', 'BTC', '', '', '', ''],
        t7: ['1,234.5', 'BTC', '', '', '', ''],
        t8: ['0', 'JPY', '1,500', 'JPY', '4.567', 'KWD'],
        t9: ['0.00', 'USD', '100.00', 'USD', '0.0015', 'BTC'],
      });
    });

    const expected = [
      { title: 't1', type: 'EXPENSE', currency: 'USD', amount: 12.34, toAmount: null, toCurrency: null },
      { title: 't2', type: 'EXPENSE', currency: 'JPY', amount: 1500, toAmount: null, toCurrency: null },
      { title: 't3', type: 'INCOME', currency: 'JPY', amount: 1234567, toAmount: null, toCurrency: null },
      { title: 't4', type: 'EXPENSE', currency: 'KWD', amount: 1.234, toAmount: null, toCurrency: null },
      { title: 't5', type: 'INCOME', currency: 'KWD', amount: 1234.5, toAmount: null, toCurrency: null },
      { title: 't6', type: 'EXPENSE', currency: 'BTC', amount: 0.00012345, toAmount: null, toCurrency: null },
      { title: 't7', type: 'INCOME', currency: 'BTC', amount: 1234.5, toAmount: null, toCurrency: null },
    ];

    it('"Import from another app" (Fern CSV) reads every amount back exactly', async () => {
      const csv = await exportCsv();
      closeInMemoryDatabase();
      await freshDb();
      await importAsApp(csv);
      expect(await imported()).toMatchObject([
        ...expected,
        { title: 't8', type: 'TRANSFER', currency: 'JPY', amount: 1500, toAmount: 4.567, toCurrency: 'KWD' },
        { title: 't9', type: 'TRANSFER', currency: 'USD', amount: 100, toAmount: 0.0015, toCurrency: 'BTC' },
      ]);
    });

    it('the manual column mapping reads every amount back exactly', async () => {
      const csv = await exportCsv();
      closeInMemoryDatabase();
      await freshDb();
      await importManually(csv);
      expect(await imported()).toMatchObject([
        ...expected,
        // the export keeps a transfer's sent amount in "Transfer Amount" (not mapped here): the received one is used
        { title: 't8', type: 'TRANSFER', currency: 'JPY', amount: 4.567, toAmount: 4.567, toCurrency: 'KWD' },
        { title: 't9', type: 'TRANSFER', currency: 'USD', amount: 0.0015, toAmount: 0.0015, toCurrency: 'BTC' },
      ]);
    });
  });

  describe('the repeated hour of a DST fall-back (America/Los_Angeles, 2024-11-03)', () => {
    const FIRST = Instant.parse('2024-11-03T08:30:00Z'); // 01:30 PDT (−07:00)
    const SECOND = Instant.parse('2024-11-03T09:30:00Z'); // 01:30 PST (−08:00)
    const NORMAL = Instant.parse('2024-11-03T12:00:00Z'); // 04:00 PST, occurs once
    const DUE_SECOND = Instant.parse('2030-11-03T09:15:00Z'); // 01:15 PST of the 2030 fall-back

    beforeEach(async () => {
      setClock({ zone: ZoneId.of('America/Los_Angeles') });
      await saveAccounts([account(1, 'Cash', 'USD')]);
      await saveTransactions([
        trn(1, { dateTime: FIRST }),
        trn(2, { dateTime: SECOND }),
        trn(3, { dateTime: NORMAL }),
        trn(4, { dateTime: null, dueDate: DUE_SECOND }),
      ]);
    });

    it('is written with its UTC offset; every other date stays a plain wall clock', async () => {
      const rows = parseCsv(await exportCsv());
      const dates = Object.fromEntries(rows.slice(1).map((r) => [r[1], [r[0], r[13]]]));
      expect(dates).toEqual({
        t1: ['2024-11-03T01:30:00-07:00', ''],
        t2: ['2024-11-03T01:30:00-08:00', ''],
        t3: ['2024-11-03T04:00:00', ''],
        t4: ['', '2030-11-03T01:15:00-08:00'],
      });
    });

    it('a zero offset is written "+00:00" (Europe/London: 01:30 BST, then 01:30 GMT)', async () => {
      setClock({ zone: ZoneId.of('Europe/London') });
      const bst = Instant.parse('2024-10-27T00:30:00Z');
      const gmt = Instant.parse('2024-10-27T01:30:00Z');
      const csv = await exportCsv([trn(1, { dateTime: bst }), trn(2, { dateTime: gmt })]);
      expect(
        parseCsv(csv)
          .slice(1)
          .map((r) => r[0]),
      ).toEqual(['2024-10-27T01:30:00+01:00', '2024-10-27T01:30:00+00:00']);
      closeInMemoryDatabase();
      await freshDb();
      await importAsApp(csv);
      expect((await imported()).map((it) => it.dateTime)).toEqual([bst.toEpochMilli(), gmt.toEpochMilli()]);
    });

    it('"Import from another app" reads both 01:30s back to their own instant', async () => {
      const csv = await exportCsv();
      closeInMemoryDatabase();
      await freshDb();
      await importAsApp(csv);
      expect((await imported()).map((it) => [it.title, it.dateTime, it.dueDate])).toEqual([
        ['t1', FIRST.toEpochMilli(), null],
        ['t2', SECOND.toEpochMilli(), null],
        ['t3', NORMAL.toEpochMilli(), null],
        ['t4', null, DUE_SECOND.toEpochMilli()],
      ]);
    });

    it('the manual column mapping reads both 01:30s back to their own instant', async () => {
      const csv = await exportCsv();
      closeInMemoryDatabase();
      await freshDb();
      await importManually(csv, 1);
      // the manual mapping has no due-date column: the planned row (no Date) isn't imported there
      expect((await imported()).map((it) => [it.title, it.dateTime])).toEqual([
        ['t1', FIRST.toEpochMilli()],
        ['t2', SECOND.toEpochMilli()],
        ['t3', NORMAL.toEpochMilli()],
      ]);
    });
  });
});
