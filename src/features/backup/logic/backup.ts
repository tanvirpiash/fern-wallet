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
import { File } from 'expo-file-system';
import { type Db, transaction } from '@fern/core/db/database';
import { currencyCode } from '@fern/core/money/currency';
import { discardPickedCopy } from '@fern/core/files';
import { yieldToUi } from '@fern/core/scheduling';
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
import type { ImportResult } from './importResult';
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

/**
 * Everything that goes into a backup (deleted rows of the tables that soft-delete are left out), read in one database
 * transaction: a write meanwhile (a save while a Drive backup runs) can't leave the tables out of step.
 */
export async function readBackupData(): Promise<BackupData> {
  return transaction((tx) => readBackupDataIn(tx));
}

async function readBackupDataIn(tx: Db): Promise<BackupData> {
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
    accountsTable.findAll(false, tx),
    budgetsTable.findAll(tx),
    categoriesTable.findAll(false, tx),
    loanRecordsTable.findAll(tx),
    loansTable.findAll(tx),
    plannedTable.findAll(tx),
    settingsTable.findAll(tx),
    // the skipped occurrences of recurring rules too (deleted rows: hidden on import, keep the rule from regenerating them)
    (async () => [...(await transactionsTable.findAll(tx)), ...(await transactionsTable.findAllSkippedPlanned(tx))])(),
    tagsTable.findAll(tx),
    tagsTable.findAllAssociations(tx),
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

/**
 * The backup zip's bytes: one `data<n>.json` entry with the UTF-16 JSON (fflate defaults, like before). The steps run
 * one after the other with the UI getting a turn in between (a progress dialog stays responsive).
 */
export async function createBackupZip(): Promise<Uint8Array> {
  const json = await generateBackupJson();
  await yieldToUi();
  const utf16 = encodeUtf16(json);
  await yieldToUi();
  return zipSync({ [backupEntryName()]: utf16 });
}

/** Writes the backup zip to `zipFileUri` (`file://` or `content://`, off the JS thread). Throws when it can't. */
export async function exportBackup(zipFileUri: string): Promise<void> {
  const bytes = await createBackupZip();
  await new File(zipFileUri).write(bytes);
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
  const [name, isFolder] = jsonFiles[0]!;
  return isFolder ? null : decodeBackupText(entries[name]!);
}

/**
 * Imports a backup zip, or a backup JSON file (anything that isn't a zip with one JSON file is read as JSON). A file
 * that can't be read or isn't a valid backup throws, and nothing is imported (NOTE: Kotlin returned zero counts, which
 * read like an empty backup; the Import and Drive screens report the failure).
 */
export async function importBackup(fileUri: string, onProgress: BackupProgress = noProgress): Promise<ImportResult> {
  let json: string | null = null;
  try {
    const bytes = await new File(fileUri).bytes();
    await yieldToUi();
    try {
      json = readBackupZip(bytes, onProgress);
    } catch {
      json = decodeBackupText(bytes);
    }
  } catch {
    json = null;
  } finally {
    // the picked file's copy in the cache isn't needed any more (it holds financial data); nothing else is deleted
    discardPickedCopy(fileUri);
  }
  await yieldToUi();
  return importBackupJson(json ?? '', onProgress);
}

/**
 * Imports a backup's JSON text (Kotlin `importJson`). Throws when it isn't a valid backup. The counts are the rows
 * the import added or changed (not deleted ones, not duplicates or rows the wallet already has as they are), so
 * importing the same backup again reports nothing; every backup row is valid, so `rowsFound` = the transactions
 * imported (none "not recognized").
 */
export async function importBackupJson(json: string, onProgress: BackupProgress = noProgress): Promise<ImportResult> {
  // parsed once (Kotlin parsed it, replaced the merged ids in the text and parsed it again)
  const decoded = decodeBackupJson(json);
  const { data, counts } = await transaction(async (tx) => {
    const merged = await mergeExistingAccountsAndCategories(decoded, tx);
    onProgress(0.4);
    return { data: merged.data, counts: await insertData(merged.data, merged, onProgress, tx) };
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
 * Backup id → the existing row it merges into: the one existing row whose name matches (trimmed, ignoring case) and
 * whose `kind` is the same (accounts: the currency). Not merged: deleted backup rows (they would delete the existing
 * row), blank names, names that two existing rows of the same kind share (ambiguous) and a backup row that already
 * has the existing row's id (a re-import).
 */
function nameMatches<T extends NamedRow>(
  existing: readonly T[],
  backup: readonly T[],
  kind: (row: T) => string = () => '',
): Map<string, T> {
  const keyOf = (row: T): string | null => {
    const name = nameKey(row.name);
    return name === '' ? null : `${name}\u0000${kind(row)}`;
  };
  const byName = new Map<string, T[]>();
  for (const it of existing) {
    const key = keyOf(it);
    if (key == null) continue;
    const group = byName.get(key);
    if (group == null) byName.set(key, [it]);
    else group.push(it);
  }
  const matches = new Map<string, T>();
  for (const it of backup) {
    if (it.isDeleted) continue;
    const key = keyOf(it);
    const group = key != null ? byName.get(key) : undefined;
    if (group?.length === 1 && group[0]!.id !== it.id) matches.set(it.id, group[0]!);
  }
  return matches;
}

/** The backup with merged ids replaced, and the existing accounts / categories they merged into (by id). */
interface MergedBackup {
  readonly data: BackupData;
  readonly accounts: ReadonlyMap<string, Account>;
  readonly categories: ReadonlyMap<string, Category>;
}

/**
 * `value` with every occurrence of the `ids` keys in its strings replaced (plain objects and arrays are walked; other
 * objects, e.g. dates, are kept as they are) — what replacing them in the JSON text did, without parsing it again.
 */
function replaceIds<T>(value: T, ids: ReadonlyMap<string, string>): T {
  const walk = (it: unknown): unknown => {
    if (typeof it === 'string') {
      let out = it;
      for (const [from, to] of ids) if (out.includes(from)) out = out.split(from).join(to);
      return out;
    }
    if (Array.isArray(it)) return it.map(walk);
    if (it != null && typeof it === 'object' && Object.getPrototypeOf(it) === Object.prototype) {
      return Object.fromEntries(Object.entries(it).map(([key, x]) => [key, walk(x)]));
    }
    return it;
  };
  return walk(value) as T;
}

/**
 * Kotlin `accommodateExistingAccountsAndCategories`: replaces (every occurrence) the ids of backup accounts and
 * categories that match an existing one by name (`nameMatches`; Kotlin: the exact name) by the existing id, so their
 * transactions, budgets, … follow. Accounts merge only in the same currency (an account without one: the base
 * currency): Kotlin merged by name alone, and the backup's amounts then counted in the existing account's currency
 * (100 EUR became 100 USD); a backup account in another currency is added as an account of its own.
 */
async function mergeExistingAccountsAndCategories(data: BackupData, tx: Db): Promise<MergedBackup> {
  const baseCurrency = await getBaseCurrency(tx);
  const currencyOf = (account: Account): string =>
    currencyCode(account.currency ?? '') ?? currencyCode(baseCurrency) ?? '';
  const accountMatches = nameMatches(await accountsTable.findAll(false, tx), data.accounts, currencyOf);
  const categoryMatches = nameMatches(await categoriesTable.findAll(false, tx), data.categories);
  const ids = new Map(Array.from([...accountMatches, ...categoryMatches], ([from, to]) => [from, to.id]));
  return {
    data: ids.size > 0 ? replaceIds(data, ids) : data,
    accounts: new Map(Array.from(accountMatches.values(), (it) => [it.id, it])),
    categories: new Map(Array.from(categoryMatches.values(), (it) => [it.id, it])),
  };
}

/**
 * Backup accounts as Kotlin saved them (`AccountMapper.toDomain` → `AccountRepository.saveMany` → `toEntity`):
 * deleted accounts and blank names are dropped; currency trimmed + upper case (else the base currency); icon
 * normalized; `isSynced = true`, `isDeleted = false`. An account merged into an existing one (same name and
 * currency) keeps the existing name and currency as stored (the rest comes from the backup). Returns the rows it
 * writes.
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

  // one after the other: the writes share one connection, so running them side by side gains nothing
  await accountsTable.saveMany(accounts, tx);
  await budgetsTable.saveMany(data.budgets, tx);
  await categoriesTable.saveMany(categories, tx);
  onProgress(0.7);

  await loansTable.saveMany(data.loans, tx);
  await loanRecordsTable.saveMany(data.loanRecords, tx);
  onProgress(0.8);

  await plannedTable.saveMany(data.plannedPaymentRules, tx);
  if (data.settings.length > 0) {
    await settingsTable.deleteAll(tx);
    await settingsTable.saveMany(data.settings, tx);
  }
  await tagsTable.saveMany(data.tags, tx);
  await tagsTable.saveAssociations(data.tagAssociations, tx);
  return counts;
}
