/**
 * Ivy Wallet backup files (Kotlin `BackupDataUseCase`): export every table + a few settings as the Ivy backup zip
 * (one `data<n>.json` in UTF-16 with a big-endian BOM), import a backup zip or a bare backup JSON file.
 *
 * Import merges into the existing data: backup accounts / categories whose name matches exactly one existing
 * account / category take its id (no duplicates); every row is upserted by id (all in one database transaction);
 * the settings row is replaced and the notification, app lock, hide balance and transfers-as-income/expense settings
 * are restored when the backup has them. Accounts go through
 * the Kotlin domain mapping (deleted ones and blank names are dropped, name / currency / icon normalized, marked
 * synced). Every write announces its table, so queries and the legacy repositories' caches refresh on their own.
 */
import { unzipSync, zipSync } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import { transaction } from '@ivy/core/db/database';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import * as accountsTable from '@ivy/features/accounts/data/accounts';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { saveAccounts, toValidAccount } from '@ivy/features/accounts/logic/accounts';
import * as budgetsTable from '@ivy/features/budgets/data/budgets';
import * as categoriesTable from '@ivy/features/categories/data/categories';
import type { Category } from '@ivy/features/categories/data/categories';
import * as loanRecordsTable from '@ivy/features/loans/data/loanRecords';
import * as loansTable from '@ivy/features/loans/data/loans';
import * as plannedTable from '@ivy/features/planned/data/plannedPaymentRules';
import * as settingsTable from '@ivy/features/settings/data/settings';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import * as tagsTable from '@ivy/features/tags/data/tags';
import * as transactionsTable from '@ivy/features/transactions/data/transactions';
import { type BackupData, decodeBackupJson, encodeBackupJson } from './backupFormat';
import { EMPTY_IMPORT_RESULT, type ImportResult } from './importResult';
import { decodeBackupText, encodeUtf16 } from './textEncoding';

/** Import progress, 0..1. */
export type BackupProgress = (progressPercent: number) => void;

const noProgress: BackupProgress = () => undefined;

// ---------------------------------------------------------------- export

/**
 * The settings in the backup, in the order Kotlin's `HashMap` wrote them (bucket order of these four keys), so the
 * JSON matches Ivy Wallet's byte for byte.
 */
function sharedPrefsData(): Record<string, string> {
  return {
    [PrefKey.transfersAsIncomeExpense]: String(prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false)),
    [PrefKey.showNotifications]: String(prefs.getBoolean(PrefKey.showNotifications, true)),
    [PrefKey.hideCurrentBalance]: String(prefs.getBoolean(PrefKey.hideCurrentBalance, false)),
    [PrefKey.lockApp]: String(prefs.getBoolean(PrefKey.lockApp, false)),
  };
}

/** Everything that goes into a backup (deleted rows of the tables that soft-delete are left out). */
export async function readBackupData(): Promise<BackupData> {
  const [
    accounts,
    budgets,
    categories,
    loanRecords,
    loans,
    plannedPaymentRules,
    settings,
    transactions,
    tags,
    tagAssociations,
  ] = await Promise.all([
    accountsTable.findAll(),
    budgetsTable.findAll(),
    categoriesTable.findAll(),
    loanRecordsTable.findAll(),
    loansTable.findAll(),
    plannedTable.findAll(),
    settingsTable.findAll(),
    // the skipped occurrences of recurring rules too (deleted rows: hidden on import, keep the rule from regenerating them)
    (async () => [...(await transactionsTable.findAll()), ...(await transactionsTable.findAllSkippedPlanned())])(),
    tagsTable.findAll(),
    tagsTable.findAllAssociations(),
  ]);
  return {
    accounts,
    budgets,
    categories,
    loanRecords,
    loans,
    plannedPaymentRules,
    settings,
    transactions,
    sharedPrefs: sharedPrefsData(),
    tags,
    tagAssociations,
  };
}

/** The backup JSON text of the current data (Kotlin `generateJsonBackup`). */
export async function generateBackupJson(): Promise<string> {
  return encodeBackupJson(await readBackupData());
}

/** `File.createTempFile("data", ".json")`'s name: a random non-negative number in between. */
function backupEntryName(): string {
  return `data${Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)}.json`;
}

/** The backup zip's bytes: one `data<n>.json` entry with the UTF-16 JSON (fflate defaults, like before). */
export async function createBackupZip(): Promise<Uint8Array> {
  const json = await generateBackupJson();
  return zipSync({ [backupEntryName()]: encodeUtf16(json) });
}

/**
 * Writes the backup zip to `zipFileUri` (`file://` or `content://`), then empties the cache directory like Kotlin
 * (`cacheDir.deleteRecursively()` after its temp files). Throws when the data can't be written.
 */
export async function exportBackup(zipFileUri: string): Promise<void> {
  const bytes = await createBackupZip();
  new File(zipFileUri).writeSync(bytes);
  clearCacheDir();
}

// ---------------------------------------------------------------- import

function hasJsonExtension(name: string): boolean {
  const dot = name.lastIndexOf('.');
  return dot !== -1 && name.substring(dot).toLowerCase() === '.json';
}

/**
 * The backup JSON inside a zip: the zip must have exactly one top-level `*.json` file (Kotlin unzipped it into the
 * cache and listed the folder). Throws when the bytes aren't such a zip; null when the entry is a folder.
 */
function readBackupZip(bytes: Uint8Array, onProgress: BackupProgress): string | null {
  const entries = unzipSync(bytes);
  // top-level names of the unzipped folder → whether it's a folder
  const topLevel = new Map<string, boolean>();
  for (const name of Object.keys(entries)) {
    const slash = name.indexOf('/');
    const first = slash === -1 ? name : name.substring(0, slash);
    const isFolder = slash !== -1;
    topLevel.set(first, (topLevel.get(first) ?? false) || isFolder);
  }
  onProgress(0.05);
  if (topLevel.size === 0) throw new Error("Couldn't unzip");
  const jsonFiles = Array.from(topLevel).filter(([name]) => hasJsonExtension(name));
  onProgress(0.1);
  if (jsonFiles.length !== 1) throw new Error("Didn't unzip exactly one file.");
  const [name, isFolder] = jsonFiles[0];
  return isFolder ? null : decodeBackupText(entries[name]);
}

/**
 * Imports a backup zip, or a backup JSON file (anything that isn't a zip with one JSON file is read as JSON). Never
 * throws: a file that can't be read or isn't a valid backup imports nothing and returns zero counts.
 */
export async function importBackup(fileUri: string, onProgress: BackupProgress = noProgress): Promise<ImportResult> {
  try {
    return await importBackupOrThrow(fileUri, onProgress);
  } catch (e) {
    console.error(`Import error: ${String(e)}`);
    return EMPTY_IMPORT_RESULT;
  }
}

/** [importBackup], but a file that can't be read or isn't a valid backup throws (nothing is imported then). */
export async function importBackupOrThrow(
  fileUri: string,
  onProgress: BackupProgress = noProgress,
): Promise<ImportResult> {
  let bytes: Uint8Array | null = null;
  const readBytes = (): Uint8Array => (bytes ??= new File(fileUri).bytesSync());
  let json: string | null;
  try {
    json = readBackupZip(readBytes(), onProgress);
  } catch {
    try {
      json = decodeBackupText(readBytes());
    } catch {
      json = null;
    }
  }
  try {
    return await importBackupJson(json ?? '', onProgress);
  } finally {
    // also after a failed import: the picked file's copy in the cache must not stay behind
    clearCacheDir();
  }
}

/** Imports a backup's JSON text (Kotlin `importJson`). Throws when it isn't a valid backup. */
export async function importBackupJson(json: string, onProgress: BackupProgress = noProgress): Promise<ImportResult> {
  const data = decodeBackupJson(await mergeExistingAccountsAndCategories(json));
  onProgress(0.4);
  await insertData(data, onProgress);
  onProgress(1.0);
  return {
    rowsFound: data.transactions.length,
    transactionsImported: data.transactions.length,
    accountsImported: data.accounts.length,
    categoriesImported: data.categories.length,
    failedRows: [],
  };
}

/** Pairs (backup id → existing id) for every name shared by exactly two of the existing + backup rows. */
function replacementPairs<T extends { readonly id: string; readonly name: string }>(
  existing: readonly T[],
  backup: readonly T[],
): [string, string][] {
  const byName = new Map<string, T[]>();
  for (const it of [...existing, ...backup]) {
    const group = byName.get(it.name);
    if (group == null) byName.set(it.name, [it]);
    else group.push(it);
  }
  return Array.from(byName.values())
    .filter((group) => group.length === 2)
    .map(([zero, first]): [string, string] => (backup.includes(zero) ? [zero.id, first.id] : [first.id, zero.id]));
}

/**
 * Kotlin `accommodateExistingAccountsAndCategories`: replaces (as text, every occurrence) the ids of backup accounts
 * and categories that share their name with an existing one by the existing id. Throws when the JSON isn't valid.
 */
async function mergeExistingAccountsAndCategories(json: string): Promise<string> {
  const data = decodeBackupJson(json);
  const existingAccounts: readonly Account[] = await accountsTable.findAll();
  const existingCategories: readonly Category[] = await categoriesTable.findAll();
  if (existingAccounts.length === 0 && existingCategories.length === 0) return json;

  const pairs = [
    ...replacementPairs(existingAccounts, data.accounts),
    ...replacementPairs(existingCategories, data.categories),
  ];
  let out = json;
  for (const [from, to] of pairs) out = out.split(from).join(to);
  return out;
}

/**
 * Backup accounts as Kotlin saved them (`AccountMapper.toDomain` → `AccountRepository.saveMany` → `toEntity`):
 * deleted accounts and blank names are dropped; currency trimmed + upper case (else the base currency); icon
 * normalized; `isSynced = true`, `isDeleted = false`.
 */
async function saveImportedAccounts(backupAccounts: readonly Account[]): Promise<void> {
  const baseCurrency = await getBaseCurrency();
  await saveAccounts(backupAccounts.flatMap((it) => toValidAccount(it, baseCurrency) ?? []));
}

const toBoolean = (text: string): boolean => text.toLowerCase() === 'true';

/** The app settings a backup carries (`sharedPrefs`). */
const RESTORED_PREFS = [
  PrefKey.showNotifications,
  PrefKey.lockApp,
  PrefKey.hideCurrentBalance,
  PrefKey.transfersAsIncomeExpense,
] as const;

/**
 * Kotlin `insertDataToDb` (same steps and progress), in one database transaction: a failing write leaves the data as
 * it was (Kotlin could stop half way, with the import reported as failed). Departing from Kotlin, the settings row
 * is only replaced when the backup has one (an empty settings table breaks every screen that reads the base currency)
 * and only the app settings the backup has are restored (Kotlin reset the missing ones, e.g. turned the app lock off).
 */
async function insertData(data: BackupData, onProgress: BackupProgress): Promise<void> {
  await transaction(async () => {
    await transactionsTable.saveMany(data.transactions);
    onProgress(0.6);

    await Promise.all([
      saveImportedAccounts(data.accounts),
      budgetsTable.saveMany(data.budgets),
      categoriesTable.saveMany(data.categories),
    ]);
    onProgress(0.7);

    await Promise.all([loansTable.saveMany(data.loans), loanRecordsTable.saveMany(data.loanRecords)]);
    onProgress(0.8);

    await Promise.all([
      plannedTable.saveMany(data.plannedPaymentRules),
      (async () => {
        if (data.settings.length === 0) return;
        await settingsTable.deleteAll();
        await settingsTable.saveMany(data.settings);
      })(),
      tagsTable.saveMany(data.tags),
      tagsTable.saveAssociations(data.tagAssociations),
    ]);
  });
  for (const key of RESTORED_PREFS) {
    const value = data.sharedPrefs[key];
    if (value != null) prefs.setBoolean(key, toBoolean(value));
  }
  onProgress(0.9);
}

/**
 * Kotlin `context.cacheDir.deleteRecursively()`: Android recreates the cache dir on the next `getCacheDir()`, Expo
 * doesn't, so only its contents are deleted. Failures are ignored.
 */
function clearCacheDir(): void {
  try {
    const cacheDir = new Directory(Paths.cache);
    if (!cacheDir.exists) return;
    for (const it of cacheDir.list()) {
      try {
        it.delete();
      } catch {
        // ignored
      }
    }
  } catch {
    // ignored
  }
}
