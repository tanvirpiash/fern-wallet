/**
 * Ivy Wallet backup files (Kotlin `BackupDataUseCase`): export every table + a few settings as the Ivy backup zip
 * (one `data<n>.json` in UTF-16 with a big-endian BOM), import a backup zip or a bare backup JSON file.
 *
 * Import merges into the existing data: backup accounts / categories whose name matches exactly one existing
 * account / category take its id (no duplicates); every row is upserted by id; the settings row is replaced; the
 * notification, app lock, hide balance and transfers-as-income/expense settings are restored. Accounts go through
 * the Kotlin domain mapping (deleted ones and blank names are dropped, name / currency / icon normalized, marked
 * synced). Every write announces its table, so queries and the legacy repositories' caches refresh on their own.
 */
import { unzipSync, zipSync } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import { currencyCode } from '@ivy/core/money/currency';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import * as accountsTable from '@ivy/features/accounts/data/accounts';
import type { Account } from '@ivy/features/accounts/data/accounts';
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
    transactionsTable.findAll(),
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
    const result = await importBackupJson(json ?? '', onProgress);
    clearCacheDir();
    return result;
  } catch (e) {
    console.error(`Import error: ${String(e)}`);
    return EMPTY_IMPORT_RESULT;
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

/** Kotlin `NotBlankTrimmedString.from`: trimmed, null when blank. */
function notBlankTrimmed(text: string): string | null {
  const trimmed = text.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** Kotlin `IconAsset.from`: trimmed, lower case; null when blank or containing a space. */
function iconAsset(icon: string): string | null {
  const trimmed = notBlankTrimmed(icon);
  return trimmed == null || trimmed.includes(' ') ? null : trimmed.toLowerCase();
}

/**
 * A backup account as Kotlin saved it (`AccountMapper.toDomain` → `AccountRepository.saveMany` → `toEntity`): deleted
 * accounts and blank names are dropped; currency trimmed + upper case (else the base currency); icon normalized;
 * `isSynced = true`, `isDeleted = false`.
 */
async function importedAccount(account: Account, baseCurrency: () => Promise<string>): Promise<Account | null> {
  if (account.isDeleted) return null;
  const name = notBlankTrimmed(account.name);
  if (name == null) return null;
  const currency = account.currency != null ? currencyCode(account.currency) : null;
  return {
    name,
    currency: currency ?? (await baseCurrency()),
    color: account.color,
    icon: account.icon != null ? iconAsset(account.icon) : null,
    orderNum: account.orderNum,
    includeInBalance: account.includeInBalance,
    isSynced: true,
    isDeleted: false,
    id: account.id,
  };
}

async function saveImportedAccounts(backupAccounts: readonly Account[]): Promise<void> {
  let base: Promise<string> | null = null;
  const baseCurrency = () => (base ??= getBaseCurrency());
  const accounts: Account[] = [];
  for (const it of backupAccounts) {
    const account = await importedAccount(it, baseCurrency);
    if (account != null) accounts.push(account);
  }
  await accountsTable.saveMany(accounts);
}

const toBoolean = (text: string): boolean => text.toLowerCase() === 'true';

/** Kotlin `insertDataToDb` (same steps and progress). */
async function insertData(data: BackupData, onProgress: BackupProgress): Promise<void> {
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

  const pending = Promise.all([
    plannedTable.saveMany(data.plannedPaymentRules),
    (async () => {
      await settingsTable.deleteAll();
      await settingsTable.saveMany(data.settings);
    })(),
    tagsTable.saveMany(data.tags),
    tagsTable.saveAssociations(data.tagAssociations),
  ]);
  const sharedPrefs = data.sharedPrefs;
  prefs.setBoolean(PrefKey.showNotifications, toBoolean(sharedPrefs[PrefKey.showNotifications] ?? 'true'));
  prefs.setBoolean(PrefKey.lockApp, toBoolean(sharedPrefs[PrefKey.lockApp] ?? 'false'));
  prefs.setBoolean(PrefKey.hideCurrentBalance, toBoolean(sharedPrefs[PrefKey.hideCurrentBalance] ?? 'false'));
  prefs.setBoolean(
    PrefKey.transfersAsIncomeExpense,
    toBoolean(sharedPrefs[PrefKey.transfersAsIncomeExpense] ?? 'false'),
  );
  await pending;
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
