/**
 * Golden tests: the backup export / import and the CSV export reproduce, byte for byte, what the Kotlin-shaped
 * implementation (`BackupDataUseCase`, `ExportCsvUseCase`) produced from the same inputs (`test/backupGolden.ts`).
 * Exports compare the JSON / CSV file bytes; imports compare the result, the progress steps and every row + setting
 * afterwards.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ZoneOffset } from '@js-joda/core';
import { unzipSync } from 'fflate';
import { File } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '@fern/core/db/database';
import { findAll as findAllTransactions } from '@fern/features/transactions/data/transactions';
import {
  GOLDEN_DIR,
  IMPORT_CASES,
  RESOURCES,
  lenientBackup,
  resource,
  seedBackupData,
  seedCsvData,
  seedExisting,
  seedPrefs,
  snapshot,
  tempFile,
  toJson,
} from '../../../../test/backupGolden';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { createBackupZip, exportBackup, generateBackupJson, importBackup } from './backup';
import { exportCsv, exportCsvToFile } from './csvExport';
import { encodeUtf16 } from './textEncoding';

const golden = (name: string): Buffer => fs.readFileSync(path.join(GOLDEN_DIR, name));
const goldenText = (name: string): string => fs.readFileSync(path.join(GOLDEN_DIR, name), 'utf8');

function zipEntry(bytes: Uint8Array): Uint8Array {
  const entries = unzipSync(bytes);
  const names = Object.keys(entries);
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^data\d+\.json$/);
  return entries[names[0]!]!;
}

/** The import's result (or that it was rejected: not a valid backup), its progress steps and every row afterwards. */
async function importFile(name: string, bytes: Uint8Array) {
  const progress: number[] = [];
  const outcome = await importBackup(tempFile(name, bytes), (p) => void progress.push(p)).then(
    (result) => ({ result: { ...result, failedRows: [...result.failedRows] } }),
    () => ({ rejected: true }),
  );
  return { ...outcome, progress, ...(snapshot() as object) };
}

describe('backup golden files', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    seedPrefs();
  });
  afterEach(() => closeInMemoryDatabase());

  it('exports every table and the settings like the Kotlin app (UTF-16 + BOM, one data<n>.json in the zip)', async () => {
    await seedBackupData();
    expect(toJson(snapshot())).toBe(goldenText('export-rich.snapshot.json'));
    const json = zipEntry(await createBackupZip());
    expect(Buffer.compare(Buffer.from(json), golden('export-rich.json'))).toBe(0);

    const uri = tempFile('export.zip', new Uint8Array());
    await exportBackup(uri);
    expect(Buffer.compare(Buffer.from(zipEntry(new File(uri).bytesSync())), golden('export-rich.json'))).toBe(0);
  });

  it('exports an empty database as just the settings', async () => {
    expect(await generateBackupJson()).toBe(goldenText('export-empty.txt'));
  });

  it('refuses to export a non-finite number (kotlinx)', async () => {
    await seedBackupData();
    getDb().runSync("UPDATE accounts SET orderNum = 1e999 WHERE name = 'Defaults'");
    await expect(generateBackupJson()).rejects.toThrow(/special floating-point/);
  });

  for (const c of IMPORT_CASES) {
    it(`imports ${c.name}`, async () => {
      if (c.seed === 'existing') await seedExisting();
      const out = await importFile(`${c.name}${c.extension}`, c.file());
      expect(toJson(out)).toBe(goldenText(`import-${c.name}.json`));
    });
  }

  it('round trip: import 450-150 → export → re-import → export is byte-identical', async () => {
    await importBackup(tempFile('rt.json', resource('backups/450-150.json')));
    const exported = encodeUtf16(await generateBackupJson());
    expect(Buffer.compare(Buffer.from(exported), golden('export-450-150.json'))).toBe(0);
    const rows = snapshot();

    closeInMemoryDatabase();
    await openInMemoryDatabase();
    seedPrefs();
    await importBackup(tempFile('rt2.json', exported));
    expect(snapshot()).toEqual(rows);
    expect(Buffer.compare(Buffer.from(encodeUtf16(await generateBackupJson())), Buffer.from(exported))).toBe(0);
  });

  it('also reads UTF-8 backups (with or without BOM), which Kotlin rejected', async () => {
    const expected = goldenText('import-lenient-empty.json');
    expect(toJson(await importFile('utf8.json', new TextEncoder().encode(lenientBackup)))).toBe(expected);

    closeInMemoryDatabase();
    await openInMemoryDatabase();
    seedPrefs();
    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode(lenientBackup)]);
    expect(toJson(await importFile('utf8-bom.json', withBom))).toBe(expected);
  });
});

describe('CSV export golden files', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    await seedCsvData();
  });
  afterEach(() => closeInMemoryDatabase());

  it('exports every transaction like the Kotlin app (UTF-16 + BOM)', async () => {
    const expected = fs.readFileSync(path.join(RESOURCES, 'csv/export-golden.csv'));
    const bytes = encodeUtf16(await exportCsv(undefined, ZoneOffset.UTC));
    expect(Buffer.compare(Buffer.from(bytes), expected)).toBe(0);
  });

  it('exports a chosen list in its order (report export)', async () => {
    const ids = JSON.parse(goldenText('csv-chosen-ids.json')) as string[];
    const byId = new Map((await findAllTransactions()).map((it) => [it.id, it]));
    const chosen = ids.map((id) => byId.get(id)!);
    expect(await exportCsv(chosen, ZoneOffset.UTC)).toBe(
      fs.readFileSync(path.join(RESOURCES, 'csv/export-golden-chosen.csv'), 'utf8'),
    );
  });

  it('writes the file in UTF-16 with the device time zone', async () => {
    const uri = tempFile('export.csv', new Uint8Array());
    expect(await exportCsvToFile(uri)).toBe(true);
    expect(Buffer.compare(Buffer.from(new File(uri).bytesSync()), Buffer.from(encodeUtf16(await exportCsv())))).toBe(0);
  });
});
