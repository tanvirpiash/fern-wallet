/**
 * Edge cases of the backup import / export (data integrity): broken files, odd content, merging, idempotence,
 * atomicity, size. Golden behaviour lives in `backup.golden.test.ts`.
 */
import { strToU8, unzipSync, zipSync } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { findAll as findAllAccounts, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { findAll as findAllCategories } from '@fern/features/categories/data/categories';
import { findAll as findAllSettings } from '@fern/features/settings/data/settings';
import { findAll as findAllTransactions } from '@fern/features/transactions/data/transactions';
import {
  seedBackupData,
  seedExisting,
  seedPrefs,
  snapshot,
  tempFile,
  utf16be,
  uuid,
} from '../../../../test/backupGolden';
import { closeInMemoryDatabase, openInMemoryDatabase, simulateNativeCalls } from '../../../../test/db/inMemoryDb';
import { createBackupZip, exportBackup, generateBackupJson, importBackup } from './backup';
import { encodeUtf16 } from './textEncoding';

const EMPTY = { rowsFound: 0, transactionsImported: 0, accountsImported: 0, categoriesImported: 0, failedRows: [] };

function backupJson(patch: (data: Record<string, unknown>) => void = () => undefined): string {
  const data: Record<string, unknown> = {
    accounts: [{ name: 'Wallet', color: 0, currency: 'EUR', id: uuid('d', 1) }],
    categories: [{ name: 'Groceries', color: 0, id: uuid('f', 1) }],
    transactions: [
      {
        accountId: uuid('d', 1),
        type: 'EXPENSE',
        amount: 3.5,
        categoryId: uuid('f', 1),
        dateTime: 1700000000000,
        id: uuid('e', 1),
      },
    ],
    settings: [{ theme: 'LIGHT', currency: 'EUR', bufferAmount: 0, name: 'Backup', id: uuid('5', 1) }],
    sharedPrefs: { lock_app: 'false' },
  };
  patch(data);
  return JSON.stringify(data);
}

const importText = (name: string, text: string) => importBackup(tempFile(name, utf16be(text)));

describe('backup import edge cases', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    seedPrefs();
  });
  afterEach(() => closeInMemoryDatabase());

  it('a truncated zip or a zip with truncated JSON is rejected and changes nothing', async () => {
    await seedExisting();
    const before = snapshot();
    const zip = zipSync({ 'data1.json': encodeUtf16(backupJson()) });
    await expect(importBackup(tempFile('cut.zip', zip.subarray(0, Math.floor(zip.length / 2))))).rejects.toThrow();
    const text = encodeUtf16(backupJson());
    const cutJson = zipSync({ 'data1.json': text.subarray(0, Math.floor(text.length / 2)) });
    await expect(importBackup(tempFile('cut-json.zip', cutJson))).rejects.toThrow();
    expect(snapshot()).toEqual(before);
  });

  it('ignores unknown fields and unknown top-level lists (newer app versions)', async () => {
    const result = await importText(
      'extra.json',
      backupJson((d) => {
        (d.accounts as Record<string, unknown>[])[0]!.futureField = { nested: [1, 2] };
        d.futureList = [{ a: 1 }];
      }),
    );
    expect(result).toMatchObject({ transactionsImported: 1, accountsImported: 1, categoriesImported: 1 });
  });

  it('keeps the settings row and the app settings that a backup leaves out', async () => {
    await seedExisting();
    const result = await importText(
      'no-settings.json',
      backupJson((d) => {
        delete d.settings;
        delete d.sharedPrefs;
      }),
    );
    expect(result.transactionsImported).toBe(1);
    // the base currency etc. stay: every screen reads the settings row
    expect((await findAllSettings()).map((it) => it.currency)).toEqual(['EUR']);
    // app lock and the other restored settings stay as they were
    expect(prefs.getBoolean(PrefKey.lockApp, false)).toBe(true);
    expect(prefs.getBoolean(PrefKey.showNotifications, true)).toBe(false);
  });

  it('replaces the settings row and app settings that the backup has, except the app lock', async () => {
    await seedExisting();
    await importText('settings.json', backupJson());
    expect((await findAllSettings()).map((it) => [it.name, it.currency])).toEqual([['Backup', 'EUR']]);
    // the backup has the lock off: this phone's setting (on) stays (turning it on asks for the fingerprint)
    expect(prefs.getBoolean(PrefKey.lockApp, false)).toBe(true);
  });

  it('a backup with the app lock on does not turn it on (that asks for the fingerprint in Settings)', async () => {
    prefs.setBoolean(PrefKey.lockApp, false);
    await importText(
      'locked.json',
      backupJson((d) => {
        d.sharedPrefs = { lock_app: 'true' };
      }),
    );
    expect(prefs.getBoolean(PrefKey.lockApp, true)).toBe(false);
  });

  it('a failure while writing leaves the data as it was (one transaction)', async () => {
    await seedExisting();
    const before = snapshot();
    // a loan amount that isn't a number is read as NaN (lenient), which the NOT NULL column refuses
    await expect(
      importText(
        'bad-loan.json',
        backupJson((d) => {
          d.loans = [{ name: 'L', amount: 'abc', type: 'LEND', id: uuid('9', 1) }];
        }),
      ),
    ).rejects.toThrow();
    expect(snapshot()).toEqual(before);
  });

  it('a failure while writing leaves the data as it was, also with many rows of other tables (device timing)', async () => {
    // the loan failed while its records were still being written in chunks: the chunks after ROLLBACK were committed
    await seedExisting();
    const before = snapshot();
    simulateNativeCalls();
    await expect(
      importText(
        'bad-loan-records.json',
        backupJson((d) => {
          d.loans = [{ name: 'L', amount: 'abc', type: 'LEND', id: uuid('9', 1) }];
          d.loanRecords = Array.from({ length: 500 }, (_, i) => ({
            loanId: uuid('9', 1),
            amount: 1,
            dateTime: 1700000000000,
            id: uuid('8', i + 1),
          }));
        }),
      ),
    ).rejects.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 50)); // anything still running has run by now
    expect(snapshot()).toEqual(before);
  });

  it('importing the same backup twice changes nothing the second time (and counts nothing)', async () => {
    await seedExisting();
    const file = tempFile('twice.json', utf16be(backupJson()));
    const bytes = new File(file).bytesSync();
    expect(await importBackup(file)).toMatchObject({ transactionsImported: 1, accountsImported: 1 });
    const once = snapshot();
    expect(await importBackup(tempFile('twice-again.json', bytes))).toEqual({ ...EMPTY, unchangedRows: 1 });
    expect(snapshot()).toEqual(once);
  });

  it('counts only the rows it added or changed: no duplicates, no deleted rows', async () => {
    await seedExisting(); // accounts Cash, Bank; categories Food, Unique existing
    const result = await importText(
      'counts.json',
      backupJson((d) => {
        const trn = (d.transactions as Record<string, unknown>[])[0]!;
        d.transactions = [
          trn,
          { ...trn, amount: 9 }, // the same id again: one row
          { ...trn, id: uuid('e', 2), isDeleted: true }, // saved deleted, not counted
          { ...trn, id: uuid('e', 3) },
        ];
        d.accounts = [
          { name: 'Wallet', color: 0, currency: 'EUR', id: uuid('d', 1) },
          { name: 'Gone', color: 0, isDeleted: true, id: uuid('d', 2) }, // dropped
          { name: '  ', color: 0, id: uuid('d', 3) }, // dropped
        ];
        d.categories = [
          { name: 'Groceries', color: 0, id: uuid('f', 1) },
          { name: 'Old', color: 0, isDeleted: true, id: uuid('f', 2) }, // saved deleted, not counted
        ];
      }),
    );
    expect(result).toEqual({
      rowsFound: 2,
      transactionsImported: 2,
      accountsImported: 1,
      categoriesImported: 1,
      failedRows: [],
    });

    // a changed row counts again, unchanged ones don't
    const again = await importText(
      'counts-again.json',
      backupJson((d) => {
        (d.transactions as Record<string, unknown>[])[0]!.amount = 11; // was 9 (the last duplicate)
        d.accounts = [{ name: 'Wallet', color: 0, currency: 'EUR', id: uuid('d', 1) }];
        d.categories = [{ name: 'Groceries', color: 5, id: uuid('f', 1) }];
      }),
    );
    expect(again).toMatchObject({ transactionsImported: 1, accountsImported: 0, categoriesImported: 1 });
  });

  it('merges a backup account / category into the existing one with the same name (its rows follow)', async () => {
    await seedExisting(); // accounts Cash, Bank; categories Food, Unique existing
    await importText(
      'merge.json',
      backupJson((d) => {
        d.accounts = [{ name: 'Cash', color: 0, currency: 'USD', id: uuid('d', 1) }];
        d.categories = [{ name: 'Food', color: 0, id: uuid('f', 1) }];
      }),
    );
    const accounts = await findAllAccounts();
    expect(accounts.filter((it) => it.name === 'Cash')).toHaveLength(1);
    const [trn] = await findAllTransactions();
    expect(trn!.accountId).toBe(uuid('a', 91));
    expect(trn!.categoryId).toBe(uuid('c', 91));
  });

  it('matches names trimmed and ignoring case ("cash" = "Cash", "Bank " = "Bank"); keeps the existing name', async () => {
    await seedExisting(); // Cash (USD), Bank (GBP); Food, Unique existing
    const result = await importText(
      'case.json',
      backupJson((d) => {
        d.accounts = [
          { name: 'cash', color: 0, currency: 'USD', id: uuid('d', 1) },
          { name: 'Bank ', color: 0, currency: 'GBP', id: uuid('d', 2) },
        ];
        d.categories = [{ name: ' FOOD', color: 0, id: uuid('f', 1) }];
      }),
    );
    expect((await findAllAccounts()).map((it) => [it.id, it.name]).sort()).toEqual([
      [uuid('a', 91), 'Cash'],
      [uuid('a', 92), 'Bank'],
    ]);
    expect((await findAllCategories()).map((it) => it.name).sort()).toEqual(['Food', 'Unique existing']);
    const [trn] = await findAllTransactions();
    expect([trn!.accountId, trn!.categoryId]).toEqual([uuid('a', 91), uuid('c', 91)]);
    expect(result).toMatchObject({ accountsImported: 2, categoriesImported: 1 }); // color / order came from the backup
  });

  it('an account of the same name in another currency is not merged: its amounts keep their currency', async () => {
    await seedExisting(); // Cash is USD
    await importText(
      'currency.json',
      backupJson((d) => {
        d.accounts = [{ name: 'CASH', color: 0, currency: 'EUR', id: uuid('d', 1) }];
      }),
    );
    // merged by name alone, the 3.50 EUR expense became a 3.50 USD expense of the existing account
    const accounts = await findAllAccounts();
    expect(accounts.find((it) => it.id === uuid('a', 91))?.currency).toBe('USD');
    expect(accounts.find((it) => it.id === uuid('d', 1))?.currency).toBe('EUR');
    expect((await findAllTransactions()).map((it) => [it.accountId, it.amount])).toEqual([[uuid('d', 1), 3.5]]);
  });

  it('an account of the same name and currency is merged (" usd " = USD; no currency = the base currency)', async () => {
    await seedExisting(); // Cash is USD
    await importText(
      'same-currency.json',
      backupJson((d) => {
        d.accounts = [{ name: 'cash', color: 0, currency: ' usd ', id: uuid('d', 1) }];
      }),
    );
    expect((await findAllTransactions()).map((it) => it.accountId)).toEqual([uuid('a', 91)]);
  });

  it('two existing rows with the same name: ambiguous, nothing is merged', async () => {
    await seedExisting();
    await saveAccounts([{ ...(await findAllAccounts())[0]!, id: uuid('a', 93), name: 'cash ' }]);
    await importText(
      'ambiguous.json',
      backupJson((d) => {
        d.accounts = [{ name: 'Cash', color: 0, currency: 'USD', id: uuid('d', 1) }];
      }),
    );
    expect((await findAllAccounts()).map((it) => it.id).sort()).toEqual([
      uuid('a', 91),
      uuid('a', 92),
      uuid('a', 93),
      uuid('d', 1),
    ]);
  });

  it('duplicate ids in a backup end up as one row (the last one)', async () => {
    await importText(
      'dup.json',
      backupJson((d) => {
        const trn = (d.transactions as Record<string, unknown>[])[0]!;
        d.transactions = [trn, { ...trn, amount: 9 }];
      }),
    );
    expect((await findAllTransactions()).map((it) => it.amount)).toEqual([9]);
  });

  it('keeps soft-deleted transactions deleted and drops deleted accounts', async () => {
    await importText(
      'deleted.json',
      backupJson((d) => {
        (d.accounts as unknown[]).push({ name: 'Gone', color: 0, isDeleted: true, id: uuid('d', 2) });
        (d.transactions as Record<string, unknown>[])[0]!.isDeleted = true;
      }),
    );
    expect((await findAllAccounts()).map((it) => it.name)).toEqual(['Wallet']);
    expect(await findAllTransactions()).toEqual([]);
    expect(getDb().getAllSync('SELECT isDeleted FROM transactions')).toEqual([{ isDeleted: 1 }]);
  });

  it('imports rows that reference missing accounts / categories as they are', async () => {
    const result = await importText(
      'orphans.json',
      backupJson((d) => {
        (d.transactions as Record<string, unknown>[])[0]!.accountId = uuid('d', 99);
        (d.transactions as Record<string, unknown>[])[0]!.categoryId = uuid('f', 99);
      }),
    );
    expect(result.transactionsImported).toBe(1);
    expect((await findAllTransactions())[0]).toMatchObject({ accountId: uuid('d', 99), categoryId: uuid('f', 99) });
  });

  it('emoji, RTL and very long names survive export → import', async () => {
    const long = 'Ä'.repeat(5000);
    const names = ['💰 Wallet 👨‍👩‍👧', 'محفظة', long];
    await importText(
      'names.json',
      backupJson((d) => {
        d.accounts = names.map((name, i) => ({ name, color: 0, currency: 'EUR', id: uuid('d', i + 1) }));
        (d.transactions as Record<string, unknown>[])[0]!.title = 'שלום 🎉 "quoted" \\ \n new line';
      }),
    );
    const zip = await createBackupZip();
    closeInMemoryDatabase();
    await openInMemoryDatabase();
    await importBackup(tempFile('names.zip', zip));
    expect((await findAllAccounts()).map((it) => it.name)).toEqual(names);
    expect((await findAllTransactions())[0]!.title).toBe('שלום 🎉 "quoted" \\ \n new line');
  });

  it('round trip with every table populated is lossless', async () => {
    await seedBackupData(); // every table, incl. loans, loan records, planned payments, budgets, tags
    const first = await createBackupZip();
    const restore = async (zip: Uint8Array) => {
      closeInMemoryDatabase();
      await openInMemoryDatabase();
      seedPrefs();
      await importBackup(tempFile('all.zip', zip));
      return snapshot() as { tables: Record<string, unknown[]> };
    };
    const once = await restore(first);
    for (const rows of Object.values(once.tables)) expect(rows.length).toBeGreaterThan(0);
    const json = await generateBackupJson();
    expect(await restore(await createBackupZip())).toEqual(once);
    expect(await generateBackupJson()).toBe(json);
  });

  it('imports a 20 000-transaction backup in reasonable time', async () => {
    const big = backupJson((d) => {
      const trn = (d.transactions as Record<string, unknown>[])[0]!;
      d.transactions = Array.from({ length: 20_000 }, (_, i) => ({ ...trn, id: uuid('e', i + 1) }));
    });
    const started = Date.now();
    const result = await importText('big.json', big);
    expect(result.transactionsImported).toBe(20_000);
    expect((await findAllTransactions()).length).toBe(20_000);
    expect(Date.now() - started).toBeLessThan(15_000);
  });

  it("deletes the picked file's copy after an import, and nothing else (other caches, files/)", async () => {
    const picked = new File(Paths.cache, 'DocumentPicker', 'picked.zip');
    picked.create({ intermediates: true, overwrite: true });
    picked.write(zipSync({ 'data1.json': encodeUtf16(backupJson()) }));
    const otherCache = new File(Paths.cache, 'http-cache', 'entry');
    otherCache.create({ intermediates: true, overwrite: true });
    const kept = new File(Paths.document, 'keep.txt');
    kept.create({ overwrite: true });
    expect((await importBackup(picked.uri)).transactionsImported).toBe(1);
    expect(picked.exists).toBe(false);
    expect(otherCache.exists).toBe(true);
    expect(kept.exists).toBe(true);

    // also when the picked file isn't a backup (its copy must not stay behind)
    const bad = new File(Paths.cache, 'DocumentPicker', 'photo.jpg');
    bad.create({ intermediates: true, overwrite: true });
    bad.write(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
    await expect(importBackup(bad.uri)).rejects.toThrow();
    expect(bad.exists).toBe(false);
  });

  it('a zip whose JSON entry name has odd characters still imports', async () => {
    const zip = zipSync({ 'Wallet Backup (1) – é.JSON': strToU8(backupJson()) });
    expect((await importBackup(tempFile('odd.zip', zip))).transactionsImported).toBe(1);
  });

  it('exports into files/ (e.g. the Drive work folder) as one data<n>.json zip', async () => {
    await seedExisting();
    const target = new File(Paths.document, 'drive_backup', 'x.zip');
    new Directory(Paths.document, 'drive_backup').create({ idempotent: true, intermediates: true });
    await exportBackup(target.uri);
    expect(Object.keys(unzipSync(target.bytesSync()))[0]).toMatch(/^data\d+\.json$/);
  });
});
