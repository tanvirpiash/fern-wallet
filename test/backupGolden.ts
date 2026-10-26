/**
 * Fixed data and cases for the backup / CSV export golden tests (`src/features/backup/logic/*.golden.test.ts`). The
 * golden files in `test/resources/backups/golden/` and `test/resources/csv/export-golden*.csv` were produced by the
 * Kotlin-shaped implementation (`BackupDataUseCase` / `ExportCsvUseCase`, removed in the domain pass) from exactly
 * these inputs; the Expo-native modules must reproduce them byte for byte. Deliberate departures (2026-10-25): a
 * backup without a settings row / without some `sharedPrefs` keys keeps the existing row / settings (Kotlin emptied
 * the settings table and reset the missing settings), so those import goldens were regenerated; the CSV export writes
 * each currency's own decimals (JPY / KWD / BTC accounts added to `seedCsvData`, `export-golden.csv` regenerated —
 * the rows of the 2-decimal currencies are unchanged).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Instant, LocalDateTime } from '@js-joda/core';
import { strToU8, zipSync } from 'fflate';
import { File, Paths } from 'expo-file-system';
import { getDb } from '@fern/core/db/database';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { saveMany as saveAccounts, type Account } from '@fern/features/accounts/data/accounts';
import { saveMany as saveBudgets } from '@fern/features/budgets/data/budgets';
import { saveMany as saveCategories, type Category } from '@fern/features/categories/data/categories';
import { LoanRecordType, saveMany as saveLoanRecords } from '@fern/features/loans/data/loanRecords';
import { LoanType, saveMany as saveLoans } from '@fern/features/loans/data/loans';
import { IntervalType, saveMany as savePlanned } from '@fern/features/planned/data/plannedPaymentRules';
import { saveMany as saveSettings, Theme } from '@fern/features/settings/data/settings';
import { saveAssociations, saveMany as saveTags } from '@fern/features/tags/data/tags';
import {
  saveMany as saveTransactions,
  TransactionType,
  type Transaction,
} from '@fern/features/transactions/data/transactions';

export const RESOURCES = path.resolve(import.meta.dirname, 'resources');
export const GOLDEN_DIR = path.join(RESOURCES, 'backups/golden');

export const uuid = (prefix: string, n: number): string =>
  `${prefix.padEnd(8, '0')}-0000-0000-0000-${String(n).padStart(12, '0')}`;

const ms = (iso: string): Instant => Instant.parse(iso);

// ---------------------------------------------------------------- DB / prefs snapshot

const TABLES: readonly (readonly [string, string])[] = [
  ['accounts', 'id'],
  ['budgets', 'id'],
  ['categories', 'id'],
  ['loans', 'id'],
  ['loan_records', 'id'],
  ['planned_payment_rules', 'id'],
  ['settings', 'id'],
  ['transactions', 'id'],
  ['tags', 'id'],
  ['tags_association', 'tagId, associatedId'],
];

/** Numbers JSON can't show (-0, NaN, ±Infinity) as tagged strings, so snapshots compare them exactly. */
function exactNumbers(_key: string, value: unknown): unknown {
  if (typeof value === 'number' && (Object.is(value, -0) || !Number.isFinite(value))) return `#number:${value}`;
  return value;
}

/** Every row of the backed-up tables (by primary key) plus every setting, as stable JSON-ready data. */
export function snapshot(): unknown {
  const tables: Record<string, unknown[]> = {};
  for (const [table, pk] of TABLES) {
    tables[table] = getDb().getAllSync(`SELECT * FROM ${table} ORDER BY ${pk}`);
  }
  const settings = Object.fromEntries(Array.from(prefs.entries()).sort(([a], [b]) => a.localeCompare(b)));
  return JSON.parse(JSON.stringify({ tables, prefs: settings }, exactNumbers));
}

export function toJson(value: unknown): string {
  return `${JSON.stringify(value, exactNumbers, 2)}\n`;
}

/** Settings the import overwrites, set to the opposite of their defaults (plus one it must keep). */
export function seedPrefs(): void {
  prefs.clear();
  prefs.setBoolean(PrefKey.showNotifications, false);
  prefs.setBoolean(PrefKey.lockApp, true);
  prefs.setBoolean(PrefKey.hideCurrentBalance, true);
  prefs.setBoolean(PrefKey.transfersAsIncomeExpense, true);
  prefs.setBoolean(PrefKey.onboardingCompleted, true);
  prefs.setString(PrefKey.lastSelectedAccountId, uuid('a', 1));
}

// ---------------------------------------------------------------- files

/** A file in the test sandbox with `bytes`; returns its URI. */
export function tempFile(name: string, bytes: Uint8Array): string {
  const file = new File(Paths.document, 'golden-inputs', name);
  file.create({ intermediates: true, overwrite: true });
  file.write(bytes);
  return file.uri;
}

export function resource(relative: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(RESOURCES, relative)));
}

export function utf16be(text: string, bom = true): Uint8Array {
  const out = new Uint8Array((bom ? 2 : 0) + text.length * 2);
  let o = 0;
  if (bom) {
    out[o++] = 0xfe;
    out[o++] = 0xff;
  }
  for (let i = 0; i < text.length; i++) {
    out[o++] = text.charCodeAt(i) >> 8;
    out[o++] = text.charCodeAt(i) & 0xff;
  }
  return out;
}

export function utf16le(text: string): Uint8Array {
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xff;
  out[1] = 0xfe;
  for (let i = 0; i < text.length; i++) {
    out[2 + i * 2] = text.charCodeAt(i) & 0xff;
    out[3 + i * 2] = text.charCodeAt(i) >> 8;
  }
  return out;
}

// ---------------------------------------------------------------- seeds

function account(n: number, name: string, overrides: Partial<Account> = {}): Account {
  return {
    name,
    currency: 'USD',
    color: -16711936,
    icon: null,
    orderNum: n,
    includeInBalance: true,
    isSynced: false,
    isDeleted: false,
    id: uuid('a', n),
    ...overrides,
  };
}

function category(n: number, name: string, overrides: Partial<Category> = {}): Category {
  return {
    name,
    color: 255,
    icon: null,
    orderNum: n,
    isSynced: false,
    isDeleted: false,
    id: uuid('c', n),
    ...overrides,
  };
}

function transaction(n: number, overrides: Partial<Transaction>): Transaction {
  return {
    accountId: uuid('a', 1),
    type: TransactionType.EXPENSE,
    amount: 1,
    toAccountId: null,
    toAmount: null,
    title: null,
    description: null,
    dateTime: ms('2024-03-01T10:00:00Z'),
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
  };
}

const settingsRow = (currency: string) => ({
  theme: Theme.DARK,
  currency,
  bufferAmount: 0,
  name: 'Me',
  isSynced: false,
  isDeleted: false,
  id: uuid('5', 1),
});

/** Every table with default and non-default values (export golden). */
export async function seedBackupData(): Promise<void> {
  await saveSettings([{ ...settingsRow('BGN'), bufferAmount: 12.5, isSynced: true }]);
  await saveAccounts([
    account(1, 'Defaults', { currency: null, orderNum: 0, color: 0 }),
    account(2, 'Every "field" \\ \n\t\u0001 €😀', {
      currency: 'EUR',
      icon: 'cash',
      orderNum: 2.5,
      includeInBalance: false,
      isSynced: true,
    }),
    account(3, 'Deleted', { isDeleted: true }),
    account(4, 'Big numbers', { orderNum: 1e21, color: 2147483647 }),
    account(5, 'Small numbers', { orderNum: 1e-5, color: -2147483648 }),
    account(6, 'Negative zero', { orderNum: -0 }),
    account(7, 'Seven digits', { orderNum: 12345678.9 }),
  ]);
  await saveBudgets([
    {
      name: 'Food budget',
      amount: 100,
      categoryIdsSerialized: null,
      accountIdsSerialized: null,
      isSynced: false,
      isDeleted: false,
      orderId: 0,
      id: uuid('b', 1),
    },
    {
      name: 'All',
      amount: 0.1,
      categoryIdsSerialized: `${uuid('c', 1)},${uuid('c', 2)}`,
      accountIdsSerialized: uuid('a', 2),
      isSynced: true,
      isDeleted: false,
      orderId: 1.5,
      id: uuid('b', 2),
    },
    {
      name: 'Deleted budget',
      amount: 1,
      categoryIdsSerialized: null,
      accountIdsSerialized: null,
      isSynced: false,
      isDeleted: true,
      orderId: 2,
      id: uuid('b', 3),
    },
  ]);
  await saveCategories([
    category(1, 'Food'),
    category(2, 'Car', { icon: 'car', orderNum: 0, isSynced: true }),
    category(3, 'Deleted category', { isDeleted: true }),
  ]);
  await saveLoans([
    {
      name: 'Defaults loan',
      amount: 50,
      type: LoanType.BORROW,
      color: 0,
      icon: null,
      orderNum: 0,
      accountId: null,
      note: null,
      isSynced: false,
      isDeleted: false,
      dateTime: null,
      id: uuid('1', 1),
    },
    {
      name: 'Full loan',
      amount: 1234.5678,
      type: LoanType.LEND,
      color: 16711680,
      icon: 'bank',
      orderNum: 3,
      accountId: uuid('a', 2),
      note: 'note "quoted"',
      isSynced: true,
      isDeleted: false,
      dateTime: LocalDateTime.parse('2023-12-31T23:59:59.999'),
      id: uuid('1', 2),
    },
  ]);
  await saveLoanRecords([
    {
      loanId: uuid('1', 1),
      amount: 10,
      note: null,
      dateTime: ms('2024-01-01T00:00:00Z'),
      interest: false,
      accountId: null,
      convertedAmount: null,
      loanRecordType: LoanRecordType.DECREASE,
      isSynced: false,
      isDeleted: false,
      id: uuid('2', 1),
    },
    {
      loanId: uuid('1', 2),
      amount: 0.5,
      note: 'interest',
      dateTime: ms('1969-12-31T23:59:59.001Z'),
      interest: true,
      accountId: uuid('a', 2),
      convertedAmount: 1.5,
      loanRecordType: LoanRecordType.INCREASE,
      isSynced: true,
      isDeleted: false,
      id: uuid('2', 2),
    },
  ]);
  await savePlanned([
    {
      startDate: null,
      intervalN: null,
      intervalType: null,
      oneTime: true,
      type: TransactionType.INCOME,
      accountId: uuid('a', 1),
      amount: 0,
      categoryId: null,
      title: null,
      description: null,
      isSynced: false,
      isDeleted: false,
      id: uuid('3', 1),
    },
    {
      startDate: ms('2024-02-29T12:00:00Z'),
      intervalN: 3,
      intervalType: IntervalType.MONTH,
      oneTime: false,
      type: TransactionType.EXPENSE,
      accountId: uuid('a', 2),
      amount: 99.99,
      categoryId: uuid('c', 1),
      title: 'Rent',
      description: 'monthly',
      isSynced: true,
      isDeleted: false,
      id: uuid('3', 2),
    },
  ]);
  await saveTransactions([
    transaction(1, { dateTime: ms('2024-03-01T10:00:00Z') }),
    transaction(2, {
      type: TransactionType.TRANSFER,
      accountId: uuid('a', 1),
      toAccountId: uuid('a', 2),
      amount: 100,
      toAmount: 50.25,
      title: 'Transfer   line',
      description: 'd',
      dateTime: ms('2024-03-02T10:00:00.123Z'),
      categoryId: uuid('c', 1),
      recurringRuleId: uuid('3', 2),
      paidForDateTime: ms('2024-03-02T00:00:00Z'),
      attachmentUrl: 'file://x',
      loanId: uuid('1', 2),
      loanRecordId: uuid('2', 2),
      isSynced: true,
    }),
    transaction(3, { type: TransactionType.INCOME, dateTime: null, dueDate: ms('2030-01-01T00:00:00Z'), amount: 1e7 }),
    transaction(4, { isDeleted: true }),
  ]);
  await saveTags([
    {
      id: uuid('7', 1),
      name: 'tag',
      description: null,
      color: 0,
      icon: null,
      orderNum: 0,
      dateTime: ms('2024-01-01T00:00:00Z'),
      isDeleted: false,
      lastSyncedTime: ms('1970-01-01T00:00:00Z'),
    },
    {
      id: uuid('7', 2),
      name: 'tag 2',
      description: 'desc',
      color: 7,
      icon: 'star',
      orderNum: 1.25,
      dateTime: ms('2024-01-02T00:00:00Z'),
      isDeleted: true,
      lastSyncedTime: ms('2024-01-03T00:00:00Z'),
    },
  ]);
  await saveAssociations([
    { tagId: uuid('7', 1), associatedId: uuid('e', 1), lastSyncedTime: ms('2024-01-01T00:00:00Z'), isDeleted: false },
    { tagId: uuid('7', 2), associatedId: uuid('e', 2), lastSyncedTime: ms('1970-01-01T00:00:00Z'), isDeleted: true },
  ]);
  prefs.setBoolean(PrefKey.showNotifications, false);
  prefs.setBoolean(PrefKey.lockApp, true);
}

/** The data the merge cases import on top of: base currency EUR, accounts "Cash" + "Bank", category "Food". */
export async function seedExisting(): Promise<void> {
  await saveSettings([settingsRow('EUR')]);
  await saveAccounts([account(91, 'Cash'), account(92, 'Bank', { currency: 'GBP' })]);
  await saveCategories([category(91, 'Food'), category(92, 'Unique existing')]);
}

/** Transactions for the CSV export golden (kept / dropped like the Kotlin domain mapping). */
export async function seedCsvData(): Promise<void> {
  await saveSettings([settingsRow(' bgn ')]);
  await saveAccounts([
    account(1, 'Cash'),
    account(2, ' Bank ', { currency: ' eur ' }),
    account(3, 'No currency', { currency: null }),
    account(4, '   '),
    account(5, 'Deleted', { isDeleted: true }),
    account(6, 'Blank currency', { currency: '  ' }),
    // each currency's own decimals (user decision 2026-10-25)
    account(7, 'Yen', { currency: 'JPY' }),
    account(8, 'Dinar', { currency: 'KWD' }),
    account(9, 'Bitcoin', { currency: 'BTC' }),
  ]);
  await saveCategories([
    category(1, 'Food'),
    category(2, ' Car '),
    category(3, 'Gone', { isDeleted: true }),
    category(4, '  '),
  ]);
  const at = (iso: string) => ms(iso);
  await saveTransactions([
    transaction(1, { amount: 12.5, categoryId: uuid('c', 1), title: 'Lunch, "big"', description: 'a\\b' }),
    transaction(2, {
      type: TransactionType.INCOME,
      accountId: uuid('a', 2),
      amount: 1234567.891,
      categoryId: uuid('c', 2),
      title: '  ',
      dateTime: at('2024-03-02T23:30:00Z'),
    }),
    transaction(3, {
      accountId: uuid('a', 3),
      amount: 0.005,
      categoryId: uuid('c', 3),
      title: 'x\ny',
      dateTime: null,
      dueDate: at('2030-06-15T08:00:00Z'),
    }),
    transaction(4, { amount: 2.675, categoryId: uuid('c', 4), dateTime: at('1970-01-01T00:00:00Z') }),
    transaction(5, { accountId: uuid('a', 4), amount: 10 }),
    transaction(6, { accountId: uuid('a', 5), amount: 10 }),
    transaction(7, { amount: 0 }),
    transaction(8, { amount: -5 }),
    transaction(9, {
      type: TransactionType.TRANSFER,
      toAccountId: uuid('a', 2),
      amount: 100,
      toAmount: 50,
      categoryId: uuid('c', 1),
      title: ' Move ',
      description: '\r\n',
    }),
    transaction(10, { type: TransactionType.TRANSFER, toAccountId: uuid('a', 2), amount: 100, toAmount: null }),
    transaction(11, { type: TransactionType.TRANSFER, toAccountId: uuid('a', 2), amount: 100, toAmount: 0 }),
    transaction(12, { type: TransactionType.TRANSFER, toAccountId: uuid('a', 1), amount: 100 }),
    transaction(13, { type: TransactionType.TRANSFER, toAccountId: null, amount: 100 }),
    transaction(14, { type: TransactionType.TRANSFER, toAccountId: uuid('a', 5), amount: 100 }),
    transaction(15, {
      type: TransactionType.TRANSFER,
      accountId: uuid('a', 2),
      toAccountId: uuid('a', 6),
      amount: 3.333,
      toAmount: 1e-7,
      dateTime: null,
      dueDate: at('2024-12-31T23:59:59.999Z'),
    }),
    transaction(16, { dateTime: null, dueDate: null }),
    transaction(18, { isDeleted: true }),
    transaction(19, { accountId: uuid('a', 6), amount: 1e21, title: '\\', dateTime: at('9999-12-31T23:59:59Z') }),
    transaction(20, {
      type: TransactionType.INCOME,
      amount: 0.015,
      dateTime: at('1969-07-20T20:17:40.5Z'),
      dueDate: at('1969-07-21T00:00:00Z'),
    }),
    transaction(21, { amount: 1000, categoryId: uuid('c', 99) }),
    transaction(22, { amount: 999.995, toAccountId: uuid('a', 2), toAmount: 5 }),
    transaction(23, { amount: 0.125, description: '  trimmed  ' }),
    // each currency's own decimals (user decision 2026-10-25): JPY 0, KWD 3, crypto without trailing zeros
    transaction(24, { accountId: uuid('a', 7), amount: 1234.5, dateTime: at('2024-02-01T10:00:00Z') }),
    transaction(25, {
      type: TransactionType.INCOME,
      accountId: uuid('a', 8),
      amount: 1.2345,
      dateTime: at('2024-02-01T09:00:00Z'),
    }),
    transaction(26, { accountId: uuid('a', 9), amount: 0.00012345, dateTime: at('2024-02-01T08:00:00Z') }),
    transaction(27, {
      type: TransactionType.TRANSFER,
      accountId: uuid('a', 7),
      toAccountId: uuid('a', 9),
      amount: 1500,
      toAmount: 0.0015,
      dateTime: at('2024-02-01T07:00:00Z'),
    }),
    transaction(28, {
      type: TransactionType.TRANSFER,
      toAccountId: uuid('a', 8),
      amount: 10,
      toAmount: 3.07,
      dateTime: at('2024-02-01T06:00:00Z'),
    }),
  ]);
}

// ---------------------------------------------------------------- import cases

export interface ImportCase {
  readonly name: string;
  /** seed before importing: none, the merge base or the rich data */
  readonly seed: 'empty' | 'existing';
  readonly file: () => Uint8Array;
  /** extension of the temp file (`.zip` / `.json`) */
  readonly extension: string;
}

const t = (millis: number) => millis;

export const lenientBackup = JSON.stringify({
  unknownTopLevel: { a: 1 },
  accounts: [
    {
      name: 123,
      currency: 456,
      color: '5',
      orderNum: '1.5',
      includeInBalance: 'false',
      isSynced: 'true',
      id: '1-2-3-4-5',
      extra: [1, 2],
    },
    { name: ' Cash ', color: 1.9, id: 'AAAAAAAA-0000-0000-0000-00000000000A' },
    { name: 'Cash', color: 0, currency: ' gbp ', icon: ' Wallet ', id: uuid('d', 2) },
    { name: '   ', color: 0, id: uuid('d', 3) },
    { name: 'Deleted one', color: 0, isDeleted: true, id: uuid('d', 4) },
    { name: 'Spacey icon', color: 0, icon: 'a b', currency: '', id: uuid('d', 5) },
    { name: 'Bank', color: 0, currency: 'GBP', id: uuid('d', 6) },
    { name: 'Twin', color: 0, id: uuid('d', 7) },
    { name: 'Twin', color: 0, id: uuid('d', 8) },
  ],
  categories: [
    { name: 'Food', color: '-1', id: uuid('f', 1) },
    { name: 'New category', color: 2, icon: null, id: uuid('f', 2) },
  ],
  budgets: [
    {
      name: 'B',
      amount: '12',
      categoryIdsSerialized: null,
      accountIdsSerialized: uuid('d', 2),
      orderId: 1,
      id: uuid('b', 1),
    },
  ],
  loans: [
    { name: 'L', amount: 5, type: 'LEND', dateTime: '1700000000123', id: uuid('9', 1) },
    { name: 'L2', amount: 1e21, type: 'BORROW', color: '7', accountId: uuid('d', 2), id: uuid('9', 2) },
  ],
  loanRecords: [{ loanId: uuid('9', 1), amount: 1.0e-5, dateTime: 1.7e12, interest: 'true', id: uuid('8', 1) }],
  plannedPaymentRules: [
    {
      startDate: null,
      intervalN: '2',
      intervalType: 'WEEK',
      oneTime: false,
      type: 'EXPENSE',
      accountId: uuid('d', 2),
      categoryId: uuid('f', 1),
      id: uuid('6', 1),
    },
  ],
  settings: [{ theme: 'AMOLED_DARK', currency: 'JPY', bufferAmount: '0', name: 7, id: uuid('5', 9) }],
  transactions: [
    {
      accountId: uuid('d', 2),
      type: 'EXPENSE',
      amount: '12.5',
      dateTime: '1700000000000',
      categoryId: uuid('f', 1),
      title: 'Lenient é "quoted" \\ \n',
      id: uuid('e', 1),
    },
    {
      accountId: '1-2-3-4-5',
      type: 'TRANSFER',
      amount: -0.0,
      toAccountId: uuid('d', 6),
      toAmount: null,
      dateTime: 1700000000001,
      isSynced: 'false',
      id: uuid('e', 2),
    },
  ],
  sharedPrefs: { show_notifications: 'TRUE', lock_app: 1, hide_current_balance: 'nope', other: 'x' },
  tags: [
    {
      id: uuid('7', 1),
      name: 'T',
      description: null,
      color: 1,
      icon: null,
      orderNum: 0,
      creationTime: 5,
      isDeleted: false,
      lastSyncTime: '6',
    },
  ],
  tagAssociations: [{ tagId: uuid('7', 1), associatedId: uuid('e', 1), lastSyncTime: 7, isDeleted: 'false' }],
});

/** A valid backup with one account and transaction, modified by `patch`. */
function smallBackup(patch: (data: Record<string, unknown>) => void): string {
  const data: Record<string, unknown> = {
    accounts: [{ name: 'Small', color: 0, id: uuid('d', 1) }],
    categories: [{ name: 'Small category', color: 0, id: uuid('f', 1) }],
    transactions: [
      { accountId: uuid('d', 1), type: 'INCOME', amount: 1.0, dateTime: t(1700000000000), id: uuid('e', 1) },
    ],
  };
  patch(data);
  return JSON.stringify(data);
}

const json16 = (text: string) => () => utf16be(text);

function zipOf(entries: Record<string, Uint8Array>): () => Uint8Array {
  return () => zipSync(entries, { mtime: new Date('2024-01-01T00:00:00Z') });
}

export const IMPORT_CASES: readonly ImportCase[] = [
  { name: 'resources-450-150-json', seed: 'empty', extension: '.json', file: () => resource('backups/450-150.json') },
  {
    name: 'android-450-150-zip',
    seed: 'empty',
    extension: '.zip',
    file: () => resource('backups/android/450-150.zip'),
  },
  {
    name: 'android-450-150-json',
    seed: 'empty',
    extension: '.json',
    file: () => resource('backups/android/450-150.json'),
  },
  {
    name: 'android-450-150-zip-merge',
    seed: 'existing',
    extension: '.zip',
    file: () => resource('backups/android/450-150.zip'),
  },
  { name: 'lenient-merge', seed: 'existing', extension: '.json', file: json16(lenientBackup) },
  { name: 'lenient-empty', seed: 'empty', extension: '.json', file: json16(lenientBackup) },
  { name: 'lenient-utf16le', seed: 'empty', extension: '.json', file: () => utf16le(lenientBackup) },
  { name: 'lenient-no-bom', seed: 'empty', extension: '.json', file: () => utf16be(lenientBackup, false) },
  { name: 'lenient-crlf', seed: 'empty', extension: '.json', file: json16(lenientBackup.replaceAll(',', ',\r\n')) },
  { name: 'empty-object', seed: 'existing', extension: '.json', file: json16('{}') },
  { name: 'small', seed: 'empty', extension: '.json', file: json16(smallBackup(() => undefined)) },
  {
    name: 'small-in-zip',
    seed: 'empty',
    extension: '.zip',
    file: zipOf({ 'Data.JSON': utf16be(smallBackup(() => undefined)), 'readme.txt': strToU8('hi') }),
  },
  {
    name: 'zip-two-json',
    seed: 'empty',
    extension: '.zip',
    file: zipOf({ 'a.json': utf16be(smallBackup(() => undefined)), 'b.json': utf16be('{}') }),
  },
  {
    name: 'zip-json-in-folder',
    seed: 'empty',
    extension: '.zip',
    file: zipOf({ 'folder/data.json': utf16be(smallBackup(() => undefined)) }),
  },
  { name: 'zip-folder-named-json', seed: 'empty', extension: '.zip', file: zipOf({ 'x.json/a.txt': strToU8('a') }) },
  { name: 'zip-no-json', seed: 'empty', extension: '.zip', file: zipOf({ 'a.txt': strToU8('a') }) },
  { name: 'zip-empty', seed: 'empty', extension: '.zip', file: zipOf({}) },
  { name: 'garbage', seed: 'existing', extension: '.zip', file: () => strToU8('PK not really a zip') },
  { name: 'empty-file', seed: 'existing', extension: '.json', file: () => new Uint8Array() },
  { name: 'not-json', seed: 'existing', extension: '.json', file: json16('{"accounts": [') },
  { name: 'top-level-array', seed: 'existing', extension: '.json', file: json16('[]') },
  { name: 'top-level-null', seed: 'existing', extension: '.json', file: json16('null') },
  {
    name: 'null-non-null-field',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.accounts as Record<string, unknown>[])[0]!.color = null))),
  },
  {
    name: 'null-defaulted-field',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.accounts as Record<string, unknown>[])[0]!.orderNum = null))),
  },
  {
    name: 'missing-required-field',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => delete (d.accounts as Record<string, unknown>[])[0]!.name)),
  },
  {
    name: 'unknown-enum',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.transactions as Record<string, unknown>[])[0]!.type = 'expense'))),
  },
  {
    name: 'invalid-uuid',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.transactions as Record<string, unknown>[])[0]!.accountId = 'nope'))),
  },
  {
    name: 'uuid-as-number',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.transactions as Record<string, unknown>[])[0]!.categoryId = 5))),
  },
  {
    name: 'boolean-as-number',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.accounts as Record<string, unknown>[])[0]!.isDeleted = 1))),
  },
  {
    name: 'number-as-boolean',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.accounts as Record<string, unknown>[])[0]!.color = true))),
  },
  {
    name: 'string-as-object',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.accounts as Record<string, unknown>[])[0]!.name = { a: 1 }))),
  },
  {
    name: 'list-null',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.budgets = null))),
  },
  {
    name: 'list-not-array',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.budgets = {}))),
  },
  {
    name: 'list-element-null',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.categories = [null]))),
  },
  {
    name: 'list-element-array',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.categories = [[]]))),
  },
  {
    name: 'shared-prefs-array',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.sharedPrefs = []))),
  },
  {
    name: 'shared-prefs-null',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.sharedPrefs = null))),
  },
  {
    name: 'shared-prefs-boolean-value',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.sharedPrefs = { lock_app: true }))),
  },
  {
    name: 'shared-prefs-null-value',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => (d.sharedPrefs = { lock_app: null }))),
  },
  {
    name: 'nullable-without-default-missing',
    seed: 'existing',
    extension: '.json',
    file: json16(
      smallBackup((d) => {
        d.budgets = [{ name: 'B', amount: 1, orderId: 0, id: uuid('b', 1) }];
        d.plannedPaymentRules = [{ oneTime: true, type: 'INCOME', accountId: uuid('d', 1), id: uuid('6', 1) }];
      }),
    ),
  },
  {
    name: 'fractional-millis',
    seed: 'existing',
    extension: '.json',
    file: json16(smallBackup((d) => ((d.transactions as Record<string, unknown>[])[0]!.dateTime = 1700000000000.7))),
  },
  {
    name: 'number-strings',
    seed: 'empty',
    extension: '.json',
    file: json16(
      smallBackup((d) => {
        d.accounts = [
          { name: 'a', color: '', orderNum: ' 2 ', id: uuid('d', 1) },
          { name: 'b', color: '0x10', orderNum: '1e3', id: uuid('d', 2) },
          { name: 'c', color: '-0', orderNum: '.5', id: uuid('d', 3) },
        ];
      }),
    ),
  },
];
