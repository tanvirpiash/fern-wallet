/**
 * Backup files (Kotlin `BackupDataUseCase`): export every table + a few settings as the backup zip
 * (one `data<n>.json` in UTF-16 with a big-endian BOM), import a backup zip or a bare backup JSON file.
 *
 * Import merges into the existing data: backup accounts / categories whose name matches exactly one existing
 * account / category (trimmed, ignoring case) take its id, name and — accounts — currency (no duplicates); every row
 * is upserted by id (all in one database transaction), so importing the same backup twice changes nothing;
 * the settings row is replaced and the notification, app lock, hide balance and transfers-as-income/expense settings
 * are restored when the backup has them. Accounts go through
 * the Kotlin domain mapping (deleted ones and blank names are dropped, name / currency / icon normalized, marked
 * synced). Every write announces its table, so queries and the legacy repositories' caches refresh on their own.
 */
import { unzipSync, zipSync } from 'fflate';
import { Directory, File, Paths } from 'expo-file-system';
import { type Db, transaction } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import * as accountsTable from '@fern/features/accounts/data/accounts';
import { toAccountRow, type Account } from '@fern/features/accounts/data/accounts';
import { accountRow, toValidAccount } from '@fern/features/accounts/logic/accounts';
import * as budgetsTable from '@fern/features/budgets/data/budgets';
import * as categoriesTable from '@fern/features/categories/data/categories';
import { toCategoryRow, type Category } from '@fern/features/categories/data/categories';
import * as loanRecordsTable from '@fern/features/loans/data/loanRecords';
import * as loansTable from '@fern/features/loans/data/loans';
import * as plannedTable from '@fern/features/planned/data/plannedPaymentRules';
import * as settingsTable from '@fern/features/settings/data/settings';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import * as tagsTable from '@fern/features/tags/data/tags';
import * as transactionsTable from '@fern/features/transactions/data/transactions';
import { toTransactionRow } from '@fern/features/transactions/data/transactions';
import { type BackupData, decodeBackupJson, encodeBackupJson } from './backupFormat';
import { EMPTY_IMPORT_RESULT, type ImportResult } from './importResult';
import { decodeBackupText, encodeUtf16 } from './textEncoding';

/** Import progress, 0..1. */
export type BackupProgress = (progressPercent: number) => void;

const noProgress: BackupProgress = () => undefined;

// ---------------------------------------------------------------- export

/**
 * The settings in the backup, in the order Kotlin's `HashMap` wrote them (bucket order of these four keys), so the
 * JSON matches the Kotlin app's byte for byte.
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

/**
 * Imports a backup's JSON text (Kotlin `importJson`). Throws when it isn't a valid backup. The counts are the rows
 * the import added or changed (not deleted ones, not duplicates or rows the wallet already has as they are), so
 * importing the same backup again reports nothing; every backup row is valid, so `rowsFound` = the transactions
 * imported (none "not recognized").
 */
export async function importBackupJson(json: string, onProgress: BackupProgress = noProgress): Promise<ImportResult> {
  const { data, counts } = await transaction(async (tx) => {
    const merged = await mergeExistingAccountsAndCategories(json, tx);
    const backup = decodeBackupJson(merged.json);
    onProgress(0.4);
    return { data: backup, counts: await insertData(backup, merged, onProgress, tx) };
  });
  for (const key of RESTORED_PREFS) {
    const value = data.sharedPrefs[key];
    if (value != null) prefs.setBoolean(key, toBoolean(value));
  }
  onProgress(0.9);
  onProgress(1.0);
  return {
    rowsFound: counts.transactions,
    transactionsImported: counts.transactions,
    accountsImported: counts.accounts,
    categoriesImported: counts.categories,
    ...(counts.unchangedTransactions > 0 && { unchangedRows: counts.unchangedTransactions }),
    failedRows: [],
  };
}

interface NamedRow {
  readonly id: string;
  readonly name: string;
  readonly isDeleted: boolean;
}

/** The name a backup row is matched by: "Cash", "cash" and " Cash " are the same account. */
const nameKey = (name: string): string => name.trim().toLowerCase();

/**
 * Backup id → the existing row it merges into: the one existing row whose name matches (trimmed, ignoring case).
 * Not merged: deleted backup rows (they would delete the existing row), blank names, names that two existing rows
 * share (ambiguous) and a backup row that already has the existing row's id (a re-import).
 */
function nameMatches<T extends NamedRow>(existing: readonly T[], backup: readonly T[]): Map<string, T> {
  const byName = new Map<string, T[]>();
  for (const it of existing) {
    const key = nameKey(it.name);
    if (key === '') continue;
    const group = byName.get(key);
    if (group == null) byName.set(key, [it]);
    else group.push(it);
  }
  const matches = new Map<string, T>();
  for (const it of backup) {
    if (it.isDeleted) continue;
    const group = byName.get(nameKey(it.name));
    if (group?.length === 1 && group[0]!.id !== it.id) matches.set(it.id, group[0]!);
  }
  return matches;
}

/** The backup JSON with merged ids replaced, and the existing accounts / categories they merged into (by id). */
interface MergedBackup {
  readonly json: string;
  readonly accounts: ReadonlyMap<string, Account>;
  readonly categories: ReadonlyMap<string, Category>;
}

/**
 * Kotlin `accommodateExistingAccountsAndCategories`: replaces (as text, every occurrence) the ids of backup accounts
 * and categories that match an existing one by name (`nameMatches`; Kotlin: the exact name) by the existing id, so
 * their transactions, budgets, … follow. Throws when the JSON isn't valid.
 */
async function mergeExistingAccountsAndCategories(json: string, tx: Db): Promise<MergedBackup> {
  const data = decodeBackupJson(json);
  const accountMatches = nameMatches(await accountsTable.findAll(false, tx), data.accounts);
  const categoryMatches = nameMatches(await categoriesTable.findAll(false, tx), data.categories);
  let out = json;
  for (const [from, to] of [...accountMatches, ...categoryMatches]) out = out.split(from).join(to.id);
  return {
    json: out,
    accounts: new Map(Array.from(accountMatches.values(), (it) => [it.id, it])),
    categories: new Map(Array.from(categoryMatches.values(), (it) => [it.id, it])),
  };
}

/**
 * Backup accounts as Kotlin saved them (`AccountMapper.toDomain` → `AccountRepository.saveMany` → `toEntity`):
 * deleted accounts and blank names are dropped; currency trimmed + upper case (else the base currency); icon
 * normalized; `isSynced = true`, `isDeleted = false`. An account merged into an existing one keeps the existing
 * name and currency (the rest comes from the backup). NOTE: when the currencies differ, the backup's transactions
 * keep their amounts — they now count in the existing account's currency (there is no reliable rate to convert).
 * Returns the rows it writes.
 */
async function importedAccounts(
  backupAccounts: readonly Account[],
  merged: ReadonlyMap<string, Account>,
  tx: Db,
): Promise<Account[]> {
  const baseCurrency = await getBaseCurrency(tx);
  return backupAccounts.flatMap((it) => {
    const existing = merged.get(it.id);
    const row = existing != null ? { ...it, name: existing.name, currency: existing.currency } : it;
    const valid = toValidAccount(row, baseCurrency);
    return valid != null ? [accountRow(valid)] : [];
  });
}

/** Backup categories (saved as they are); one merged into an existing category keeps the existing name. */
function importedCategories(backupCategories: readonly Category[], merged: ReadonlyMap<string, Category>): Category[] {
  return backupCategories.map((it) => {
    const existing = merged.get(it.id);
    return existing != null ? { ...it, name: existing.name } : it;
  });
}

/**
 * How many of `rows` (not deleted; the last one of an id, like the upsert) are new or differ from the existing row
 * with their id (compared as stored: `toRow`).
 */
function addedOrChanged<T extends { readonly id: string; readonly isDeleted: boolean }>(
  rows: readonly T[],
  existing: readonly T[],
  toRow: (value: T) => object,
): number {
  const before = new Map(existing.map((it) => [it.id, toRow(it) as Record<string, unknown>]));
  let count = 0;
  for (const row of new Map(rows.map((it) => [it.id, it])).values()) {
    if (row.isDeleted) continue;
    const old = before.get(row.id);
    const now = toRow(row) as Record<string, unknown>;
    if (old == null || Object.keys(old).some((key) => old[key] !== now[key])) count++;
  }
  return count;
}

const toBoolean = (text: string): boolean => text.toLowerCase() === 'true';

/**
 * The app settings restored from a backup's `sharedPrefs`. The app lock is written to backups (format) but never
 * restored: turning it on asks for the fingerprint first, so it stays as it is on this phone (user decision
 * 2026-10-26).
 */
const RESTORED_PREFS = [
  PrefKey.showNotifications,
  PrefKey.hideCurrentBalance,
  PrefKey.transfersAsIncomeExpense,
] as const;

/**
 * Kotlin `insertDataToDb` (same steps and progress), in the import's database transaction: a failing write leaves the
 * data as it was (Kotlin could stop half way, with the import reported as failed). Departing from Kotlin, the
 * settings row is only replaced when the backup has one (an empty settings table breaks every screen that reads the
 * base currency) and only the app settings the backup has are restored (Kotlin reset the missing ones, e.g. turned
 * the app lock off; restored by the caller once the transaction committed). Returns the counts of added / changed
 * transactions, accounts and categories.
 */
async function insertData(
  data: BackupData,
  merged: MergedBackup,
  onProgress: BackupProgress,
  tx: Db,
): Promise<{ transactions: number; accounts: number; categories: number; unchangedTransactions: number }> {
  const accounts = await importedAccounts(data.accounts, merged.accounts, tx);
  const categories = importedCategories(data.categories, merged.categories);
  const transactionCount = addedOrChanged(data.transactions, await transactionsTable.findAll(tx), toTransactionRow);
  const liveTransactions = Array.from(new Map(data.transactions.map((it) => [it.id, it])).values()).filter(
    (it) => !it.isDeleted,
  ).length;
  const counts = {
    transactions: transactionCount,
    unchangedTransactions: liveTransactions - transactionCount,
    accounts: addedOrChanged(accounts, await accountsTable.findAll(false, tx), toAccountRow),
    categories: addedOrChanged(categories, await categoriesTable.findAll(false, tx), toCategoryRow),
  };

  await transactionsTable.saveMany(data.transactions, tx);
  onProgress(0.6);

  await Promise.all([
    accountsTable.saveMany(accounts, tx),
    budgetsTable.saveMany(data.budgets, tx),
    categoriesTable.saveMany(categories, tx),
  ]);
  onProgress(0.7);

  await Promise.all([loansTable.saveMany(data.loans, tx), loanRecordsTable.saveMany(data.loanRecords, tx)]);
  onProgress(0.8);

  await Promise.all([
    plannedTable.saveMany(data.plannedPaymentRules, tx),
    (async () => {
      if (data.settings.length === 0) return;
      await settingsTable.deleteAll(tx);
      await settingsTable.saveMany(data.settings, tx);
    })(),
    tagsTable.saveMany(data.tags, tx),
    tagsTable.saveAssociations(data.tagAssociations, tx),
  ]);
  return counts;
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
