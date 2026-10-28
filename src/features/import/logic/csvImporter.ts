/**
 * The CSV importer — one implementation for both import flows (the Kotlin app had two: `CSVImporter` for exports
 * of known apps, `CSVImporterV2` for the manual column mapping):
 *
 * - `importRows` is the shared core: maps every row to a transaction (finding or creating its accounts and category
 *   by name, ignoring case — an account in the row's currency), lets the source join rows, saves the transactions and
 *   counts what was imported (a row the repository rules reject fails).
 * - `importSourceCsv` maps rows with an app's `RowMapping` (`sourceMappings.ts`; Kotlin `CSVImporter`).
 * - `importMappedCsv` maps rows with the user's column mapping (`parseFields.ts`; Kotlin `CSVImporterV2`).
 *
 * The two row mappers keep their own parsing rules (types, amounts, dates differ), so a file imports exactly as before.
 * Progress: the first half maps rows, the second half saves the transactions.
 */
import { DateTimeFormatter } from '@fern/core/time/dateTimeFormatter';
import { toLowerCaseLocal, isBlank, isNotBlank, toDoubleOrNull, toIntOrNull } from '@fern/core/text';
import { type Instant, LocalDateTime } from '@js-joda/core';
import { toUTC } from '@fern/core/time/clock';
import {
  type DayMonthOrder,
  fileDayMonthOrder,
  inferDayMonthOrder,
  orderedPatterns,
  mayParse,
  parseCsvDate,
  parseMoment,
} from './csvDates';
import * as Crypto from 'expo-crypto';
import {
  findAllIds as findAllTransactionIds,
  type Transaction,
  TransactionType,
} from '@fern/features/transactions/data/transactions';
import { EMPTY_IMPORT_RESULT, type FailedRow, type ImportResult } from '@fern/features/backup/logic/importResult';
import { ARGB_GREEN, ARGB_INDIGO_DARK, COLOR_PICKER_FREE_ARGB } from '@fern/core/colors';
import { Money } from '@fern/core/money/decimal';
import { detectCsvSeparator, parseCsv } from '@fern/core/csv/opencsv';
import { type Db, transaction, transactionProgress } from '@fern/core/db/database';
import type { ColumnMappings, CsvRow } from './columnMapping';
import {
  createAccount,
  createCategory,
  loadAccounts,
  loadBaseCurrency,
  loadCategories,
  saveTransactions,
  transactionRow,
  type NamedItem,
} from './importStore';
import {
  extractValue,
  parseAccount,
  parseAccountCurrency,
  normalizeNumberText,
  parseAmount,
  parseCategory,
  parseDate,
  parseTitle,
  parseToAccount,
  parseToAccountCurrency,
  parseTransactionType,
} from './parseFields';
import type { RowMapping } from './sourceMappings';
import { currencyCode, currencyInfo } from '@fern/core/money/currency';
import { yieldToUi } from '@fern/core/scheduling';
import { validAccountsById } from '@fern/features/accounts/logic/accounts';

export type { NamedItem };

/** A transaction mapped from a CSV row, before it's saved. */
export interface ImportedTransaction {
  readonly id: string;
  readonly type: TransactionType;
  /** > 0 */
  readonly amount: number;
  readonly accountId: string;
  readonly toAccountId: string | null;
  readonly toAmount: number;
  readonly dateTime: Instant | null;
  readonly dueDate: Instant | null;
  readonly categoryId: string | null;
  readonly title: string | null;
  readonly description: string | null;
}

export interface JoinResult {
  readonly transactions: readonly ImportedTransaction[];
  /** rows merged into another row's transaction (they don't count as rows found) */
  readonly mergedCount: number;
}

/**
 * Finds or creates the accounts and categories of one import: by name, ignoring case; an account also by the row's
 * currency when it has a known one.
 */
export interface ImportContext {
  /** the base currency: new accounts without a (known) currency get it */
  readonly baseCurrency: string;
  /** the account's id; null for a blank name or an account that can't be created */
  account(
    name: string | null,
    color: number | null,
    icon: string | null,
    orderNum: number | null,
    currency: string | null,
  ): Promise<string | null>;
  /** null for a blank name */
  category(
    name: string | null,
    color: number | null,
    icon: string | null,
    orderNum: number | null,
  ): Promise<NamedItem | null>;
}

export type ProgressListener = (progressPercent: number) => void;

export { EMPTY_IMPORT_RESULT };

// ---------------------------------------------------------------- shared core

interface ImportRowsOptions<Row> {
  readonly mapRow: (row: Row, context: ImportContext) => Promise<ImportedTransaction | null>;
  /** the row's values for the failed-rows list */
  readonly content: (row: Row) => readonly string[];
  readonly join?: (transactions: readonly ImportedTransaction[]) => JoinResult;
  readonly onProgress: ProgressListener;
  /** the row's transaction id (Fern exports), null when it has none: a row whose id exists is a duplicate */
  readonly idOf?: (row: Row) => string | null;
}

/**
 * Maps, joins and saves `rows` (header already removed), in one database transaction: an import that fails part way
 * leaves no accounts, categories or transactions behind (Kotlin kept what it had saved so far), and screens refresh
 * once at the end instead of once per row.
 */
/** Rows between two turns of the UI during an import (its progress moves, touches are handled). */
const ROWS_PER_STEP = 200;

/** `onProgress` only when the whole percent changes (a state update per row re-rendered the screen per row). */
function percentReporter(onProgress: ProgressListener): ProgressListener {
  let last = -1;
  return (progressPercent) => {
    const percent = Math.floor(progressPercent * 100);
    if (percent === last) return;
    last = percent;
    onProgress(progressPercent);
  };
}

export function importRows<Row>(rows: readonly Row[], options: ImportRowsOptions<Row>): Promise<ImportResult> {
  return transaction((tx) => importRowsNow(rows, options, tx));
}

async function importRowsNow<Row>(
  rows: readonly Row[],
  options: ImportRowsOptions<Row>,
  tx: Db,
): Promise<ImportResult> {
  const rowsCount = rows.length;
  const onProgress = percentReporter(options.onProgress);
  const context = await createImportContext(tx);
  const initialAccountsCount = context.accountsCount();
  const initialCategoriesCount = context.categoriesCount();

  const failedRows: FailedRow[] = [];
  const duplicateRows: FailedRow[] = [];
  const mapped: ImportedTransaction[] = [];
  /** the CSV row of each mapped transaction (a joined one keeps its first row's id) */
  const sourceRows = new Map<string, FailedRow>();
  // ids already in the wallet (deleted rows too) and those seen earlier in the file
  const knownIds = options.idOf != null ? new Set(await findAllTransactionIds(tx)) : new Set<string>();
  for (const [index, row] of rows.entries()) {
    const progressPercent = rowsCount > 0 ? index / rowsCount : 0.0;
    onProgress(progressPercent / 2);
    if (index > 0 && index % ROWS_PER_STEP === 0) {
      // mapping runs no statement for long stretches: the transaction is busy, not stuck
      transactionProgress();
      await yieldToUi();
    }

    const id = options.idOf?.(row) ?? null;
    if (id != null) {
      if (knownIds.has(id)) {
        // already imported (NOTE: Kotlin ignored the id column, so importing a file again duplicated every row)
        duplicateRows.push({ index: index + 2, content: options.content(row) });
        continue;
      }
      knownIds.add(id);
    }

    const transaction = await options.mapRow(row, context);
    // + 1 because we skip the header and + 1 because rows don't start from zero
    const source = { index: index + 2, content: options.content(row) };
    if (transaction == null) {
      failedRows.push(source);
    } else {
      mapped.push(transaction);
      sourceRows.set(transaction.id, source);
    }
  }
  const { transactions, mergedCount } = options.join?.(mapped) ?? { transactions: mapped, mergedCount: 0 };

  // the stored rows: a transaction the repository rules reject (a transfer to the same account, or without a
  // destination) fails its row — it was dropped silently but counted as imported (NOTE: Kotlin dropped it too).
  // The valid accounts are read once (the mapping created the import's own).
  const accounts = await validAccountsById(tx);
  const stored: Transaction[] = [];
  for (const transaction of transactions) {
    const row = transactionRow(transaction, (id) => accounts.has(id));
    if (row != null) stored.push(row);
    else {
      const source = sourceRows.get(transaction.id);
      if (source != null) failedRows.push(source);
    }
  }
  failedRows.sort((a, b) => a.index - b.index);

  for (let index = 0; index < stored.length; index += ROWS_PER_STEP) {
    onProgress(0.5 + (rowsCount > 0 ? index / stored.length : 0.0) / 2);
    if (index > 0) await yieldToUi();
    await saveTransactions(stored.slice(index, index + ROWS_PER_STEP), tx);
  }

  return {
    rowsFound: rowsCount - mergedCount - duplicateRows.length,
    transactionsImported: stored.length,
    accountsImported: context.accountsCount() - initialAccountsCount,
    categoriesImported: context.categoriesCount() - initialCategoriesCount,
    failedRows,
    duplicateRows,
  };
}

async function createImportContext(
  tx: Db,
): Promise<ImportContext & { accountsCount(): number; categoriesCount(): number }> {
  let accounts = await loadAccounts(tx);
  let categories = await loadCategories(tx);
  const baseCurrency = await loadBaseCurrency(tx);
  let newAccountColorIndex = 0;
  let newCategoryColorIndex = 0;

  /** `COLOR_PICKER_COLORS_FREE.getOrElse(index++) { index = 0; first }` (the next one is the first again) */
  const nextAccountColor = (): number => {
    const color = COLOR_PICKER_FREE_ARGB[newAccountColorIndex++];
    if (color != null) return color;
    newAccountColorIndex = 0;
    return COLOR_PICKER_FREE_ARGB[0]!;
  };
  const nextCategoryColor = (): number => {
    const color = COLOR_PICKER_FREE_ARGB[newCategoryColorIndex++];
    if (color != null) return color;
    newCategoryColorIndex = 0;
    return COLOR_PICKER_FREE_ARGB[0]!;
  };

  return {
    baseCurrency,
    accountsCount: () => accounts.length,
    categoriesCount: () => categories.length,

    async account(name, color, icon, orderNum, currency) {
      if (name == null || isBlank(name)) return null;
      // a row with a currency joins the account of that name in that currency, else gets a new one: merged by name
      // alone, 100 EUR became 100 USD in a USD account of the same name (NOTE: Kotlin matched the name only)
      const wanted = knownCurrency(currency);
      const existing = accounts.find(
        (it) =>
          toLowerCaseLocal(name) === toLowerCaseLocal(it.name) &&
          (wanted == null || (currencyCode(it.currency ?? '') ?? currencyCode(baseCurrency)) === wanted),
      );
      if (existing != null) return existing.id;

      let colorArgb: number;
      if (color != null) colorArgb = color;
      else if (toLowerCaseLocal(name).includes('cash')) colorArgb = ARGB_GREEN;
      else if (toLowerCaseLocal(name).includes('revolut')) colorArgb = ARGB_INDIGO_DARK;
      else colorArgb = nextAccountColor();

      const id = await createAccount(
        { name, currency: accountCurrency(baseCurrency, currency), color: colorArgb, icon, orderNum },
        tx,
      );
      if (id == null) return null;
      accounts = await loadAccounts(tx);
      return id;
    },

    async category(name, color, icon, orderNum) {
      if (name == null || isBlank(name)) return null;
      const existing = categories.find((it) => toLowerCaseLocal(name) === toLowerCaseLocal(it.name));
      if (existing != null) return existing;

      const category = await createCategory({ name, color: color ?? nextCategoryColor(), icon, orderNum }, tx);
      if (category != null) categories = await loadCategories(tx);
      return category;
    },
  };
}

/** The code of a known currency, else null (blank or unknown). */
function knownCurrency(code: string | null): string | null {
  try {
    return code != null && isNotBlank(code) ? (currencyInfo(code)?.code ?? null) : null;
  } catch {
    return null;
  }
}

/** A known currency code, else the base currency. */
function accountCurrency(baseCurrency: string, code: string | null): string {
  return knownCurrency(code) ?? baseCurrency;
}

function newTransactionId(): string {
  return Crypto.randomUUID();
}

/**
 * The Kotlin importers built the amounts as `BigDecimal` while mapping a row; an amount that can't be one (NaN) threw
 * there, before any transaction was saved — so does this.
 */
function checkDecimal(amount: number): void {
  Money.of(amount);
}

/** `TimeConverter.toUTC`: a CSV date-time is a wall-clock value in the app zone. */
function toInstant(dateTime: LocalDateTime): Instant {
  return toUTC(dateTime);
}

// ---------------------------------------------------------------- import from another app (Kotlin `CSVImporter`)

/**
 * Imports `csv` (an app's export, normalized) with that app's mapping. The rows that couldn't be imported are listed
 * (NOTE: Kotlin's list was always empty here, `failedRows.add` on a persistent list).
 */
export async function importSourceCsv(
  csv: string,
  rowMapping: RowMapping,
  onProgress: ProgressListener,
): Promise<ImportResult> {
  // `,`, `;` or tab (NOTE: Kotlin read only `,`)
  const rows = parseCsv(csv, 1, detectCsvSeparator(csv));
  // one day / month order for the whole file: from its dates, else the device locale's
  const order = fileDayMonthOrder(
    rows.flatMap((row) => [extract(row, rowMapping.date), extract(row, rowMapping.dueDate)]),
  );
  // a file repeats its dates: each one is worked out once (mapping, order and today stay the same during an import)
  const dates = new Map<string | null, ReturnType<typeof mapDate>>();
  const dateOf = (text: string | null) => {
    let date = dates.get(text);
    if (date === undefined) dates.set(text, (date = mapDate(rowMapping, text, order)));
    return date;
  };
  return importRows(rows, {
    mapRow: (row, context) => mapSourceRow(row, rowMapping, dateOf, context),
    content: (row) => row,
    join: rowMapping.joinTransactions,
    onProgress,
    idOf: (row) => csvTransactionId(row, rowMapping),
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The row's transaction id (Fern exports: the "ID" column), when it is a UUID. */
function csvTransactionId(row: readonly string[], m: RowMapping): string | null {
  const id = extract(row, m.id)?.trim() ?? null;
  return id != null && UUID.test(id) ? id.toLowerCase() : null;
}

async function mapSourceRow(
  row: readonly string[],
  m: RowMapping,
  dateOf: (text: string | null) => ReturnType<typeof mapDate>,
  context: ImportContext,
): Promise<ImportedTransaction | null> {
  const type = mapType(row, m);
  if (type == null) return null;

  const toAccountId =
    type === TransactionType.TRANSFER
      ? await context.account(
          extract(row, m.toAccount),
          toIntOrNullOrNull(extract(row, m.toAccountColor)),
          extract(row, m.toAccountIcon),
          toDoubleOrNullOrNull(extract(row, m.toAccountOrderNum)),
          extract(row, m.toAccountCurrency),
        )
      : null;

  const csvAmount =
    type !== TransactionType.TRANSFER ? mapAmount(extract(row, m.amount)) : mapAmount(extract(row, m.transferAmount));
  if (csvAmount == null) return null;
  const amount = Math.abs(csvAmount);
  // Cannot save transactions with zero amount
  if (amount <= 0) return null;

  const toAmount = type === TransactionType.TRANSFER ? mapAmount(extract(row, m.toAmount)) : null;

  const dateTime = dateOf(
    m.timeOnly != null
      ? // date and time are separate columns: join them with a space
        `${extract(row, m.date)} ${extract(row, m.timeOnly)}`
      : extract(row, m.date),
  );
  const dueDate = dateOf(extract(row, m.dueDate));
  // a date that doesn't parse (or an impossible day: 31/04) fails the row
  if (dateTime === INVALID_DATE || dueDate === INVALID_DATE) return null;
  // Cannot save transactions without any date
  if (dateTime == null && dueDate == null) return null;

  const accountId = await context.account(
    extract(row, m.account),
    toIntOrNullOrNull(extract(row, m.accountColor)),
    extract(row, m.accountIcon),
    toDoubleOrNullOrNull(extract(row, m.accountOrderNum)),
    extract(row, m.accountCurrency),
  );
  if (accountId == null) return null;

  const category = await context.category(
    extract(row, m.category),
    toIntOrNullOrNull(extract(row, m.categoryColor)),
    extract(row, m.categoryIcon),
    toDoubleOrNullOrNull(extract(row, m.categoryOrderNum)),
  );

  checkDecimal(amount);
  checkDecimal(toAmount ?? amount);
  return m.transformTransaction(
    {
      // the export's id keeps a re-import from duplicating it (NOTE: Kotlin always made a new one)
      id: csvTransactionId(row, m) ?? newTransactionId(),
      type,
      amount,
      accountId,
      toAccountId,
      toAmount: toAmount ?? amount,
      dateTime,
      dueDate,
      categoryId: category?.id ?? null,
      title: extract(row, m.title),
      description: extract(row, m.description),
    },
    category,
    csvAmount,
  );
}

function mapType(row: readonly string[], m: RowMapping): TransactionType | null {
  // No type column: every row is an expense (Fortune City)
  if (m.type == null) return TransactionType.EXPENSE;

  const type = extract(row, m.type);
  if (type == null) return null;
  // default is expense as some apps only declare transfers
  if (isBlank(type)) return TransactionType.EXPENSE;

  const normalizedType = toLowerCaseLocal(type);
  if (normalizedType.includes('income')) return TransactionType.INCOME;
  if (normalizedType.includes('expense')) return TransactionType.EXPENSE;
  if (normalizedType.includes('transfer')) return TransactionType.TRANSFER;
  // Financisto mixes the type with another (ignored) column
  return m.defaultTypeToExpense ? TransactionType.EXPENSE : null;
}

/**
 * An app export's amount: the decimal separator is recognized ("1,500.00", "-12,5", BudgetBakers' "-12 50") —
 * Kotlin dropped every ',' ("-12,5" → -125) and skipped "-12 50"; other texts as Kotlin read them.
 */
function mapAmount(amount: string | null): number | null {
  if (amount == null || isBlank(amount)) return null;
  return toDoubleOrNull(normalizeNumberText(amount) ?? amount.replaceAll(',', ''));
}

const SUPPORTED_DATE_TIME_PATTERNS = [
  'dd/MM/yyyy HH:mm',
  'dd/MM/yyyy HH:mm:ss',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-dd-MM HH:mm:ss',
  'yyyy/MM/dd HH:mm:ss',
  'MM/dd/yyyy HH:mm:ss',
  'dd/MM/yyyy h:mm a',

  // Fortune City Date variations with 24-h
  'd/M/yyyy HH:mm',
  'd/MM/yyyy HH:mm',
  'dd/M/yyyy HH:mm',
  'dd/MM/yyyy HH:mm',
  'M/d/yyyy HH:mm',
  'M/dd/yyyy HH:mm',
  'MM/d/yyyy HH:mm',
  'MM/dd/yyyy HH:mm',

  // Fortune City Date variations with 12-h (am/pm)
  'd/M/yyyy h:mm a',
  'd/MM/yyyy h:mm a',
  'dd/M/yyyy h:mm a',
  'dd/MM/yyyy h:mm a',
  'M/d/yyyy h:mm a',
  'M/dd/yyyy h:mm a',
  'MM/d/yyyy h:mm a',
  'MM/dd/yyyy h:mm a',

  // Fortune City Date with "-" variations with 24-h
  'd-M-yyyy HH:mm',
  'd-MM-yyyy HH:mm',
  'dd-M-yyyy HH:mm',
  'dd-MM-yyyy HH:mm',
  'M-d-yyyy HH:mm',
  'M-dd-yyyy HH:mm',
  'MM-d-yyyy HH:mm',
  'MM-dd-yyyy HH:mm',

  // Fortune City Date with "-" variations with 12-h (am/pm)
  'd-M-yyyy h:mm a',
  'd-MM-yyyy h:mm a',
  'dd-M-yyyy h:mm a',
  'dd-MM-yyyy h:mm a',
  'M-d-yyyy h:mm a',
  'M-dd-yyyy h:mm a',
  'MM-d-yyyy h:mm a',
  'MM-dd-yyyy h:mm a',

  // More Fortune City Date formats
  'dd-MM-yy H:mm',
  'dd-MM-yy HH:mm',
  'MM-dd-yy H:mm',
  'MM-dd-yy HH:mm',
];

const SUPPORTED_DATE_ONLY_PATTERNS = ['M/d/yyyy', 'yyyy-MM-dd', 'yyyy/MM/dd', 'd/M/yyyy', 'M-d-yyyy', 'd-M-yyyy'];

const ISO_FORMATS = [
  DateTimeFormatter.ISO_DATE_TIME,
  DateTimeFormatter.ISO_INSTANT,
  DateTimeFormatter.ISO_LOCAL_DATE_TIME,
  DateTimeFormatter.ISO_OFFSET_DATE_TIME,
  DateTimeFormatter.ISO_ZONED_DATE_TIME,
  DateTimeFormatter.RFC_1123_DATE_TIME,
];

const INVALID_DATE = 'invalid';

/**
 * The row's date: the mapping's formats first, then the supported patterns of the file's day / month order (a value
 * that only reads the other way — a field above 12 — that way), then timestamps with an offset, then ISO. Null when there is no date, `INVALID_DATE` when it doesn't parse. NOTE: Kotlin
 * tried day-first date-times but month-first dates (one file read both ways), resolved impossible days to the month's
 * end and dated an unparseable value one year ago.
 */
function mapDate(m: RowMapping, dateString: string | null, order: DayMonthOrder): Instant | null | typeof INVALID_DATE {
  if (dateString == null || isBlank(dateString)) return null;
  const formats = [m.dateOnlyFormat, m.dateTimeFormat].flatMap((it) => (it != null ? [it] : []));
  // a value that can only be read the other way ("15/1/2023" in a month-first file) is read that way
  const ownOrder = inferDayMonthOrder([dateString]);
  const orders = ownOrder != null && ownOrder !== order ? [order, ownOrder] : [order];
  for (const pattern of [
    ...formats,
    ...orders.flatMap((it) => [
      ...orderedPatterns(SUPPORTED_DATE_TIME_PATTERNS, it),
      ...orderedPatterns(SUPPORTED_DATE_ONLY_PATTERNS, it),
    ]),
  ]) {
    if (!mayParse(dateString, pattern)) continue;
    try {
      return toInstant(parseCsvDate(dateString, pattern));
    } catch {
      // try the next one
    }
  }

  const moment = parseMoment(dateString);
  if (moment != null) return moment;

  for (const format of ISO_FORMATS) {
    try {
      return toInstant(LocalDateTime.parse(dateString, format));
    } catch {
      // try the next one
    }
  }

  console.error(`Import: Cannot parse ${dateString}`);
  return INVALID_DATE;
}

/*
 * NOTE (one-zone rule, `@fern/core/time/clock`): the parsed date-time is the CSV's wall clock in the app zone. Kotlin
 * shifted it by the device zone's offset (`convertLocalToUTC`, the offset *now*) and then converted it with the
 * device zone again, so an import landed one offset early (Dhaka: 6 hours) and an export → import didn't round-trip.
 */

/** `List<String>.extract(index)`: null for an unmapped or missing column. */
function extract(row: readonly string[], index: number | null): string | null {
  return index != null ? (row[index] ?? null) : null;
}

function toIntOrNullOrNull(s: string | null): number | null {
  return s != null ? toIntOrNull(s) : null;
}

function toDoubleOrNullOrNull(s: string | null): number | null {
  return s != null ? toDoubleOrNull(s) : null;
}

// ---------------------------------------------------------------- manual column mapping (Kotlin `CSVImporterV2`)

/** Imports `csv` (row 0 = header) with the user's column mappings. */
export async function importMappedCsv(
  csv: readonly CsvRow[],
  mappings: ColumnMappings,
  onProgress: ProgressListener,
): Promise<ImportResult> {
  return importRows(csv.slice(1), {
    mapRow: (row, context) => mapMappedRow(row, mappings, context),
    content: (row) => row.values,
    onProgress,
  });
}

async function mapMappedRow(
  row: CsvRow,
  f: ColumnMappings,
  context: ImportContext,
): Promise<ImportedTransaction | null> {
  const type = parseTransactionType(extractValue(row, f.type), f.type.metadata);
  if (type == null) return null;

  const toAccountId =
    type === TransactionType.TRANSFER
      ? await context.account(
          parseToAccount(extractValue(row, f.toAccount), f.toAccount.metadata),
          null,
          null,
          null,
          parseToAccountCurrency(extractValue(row, f.toAccountCurrency), f.toAccountCurrency.metadata) ??
            parseAccountCurrency(extractValue(row, f.accountCurrency), f.accountCurrency.metadata),
        )
      : null;

  const toAmount =
    type === TransactionType.TRANSFER ? parseAmount(extractValue(row, f.toAmount), f.toAmount.metadata) : null;
  // A transfer sends its "Amount" and receives its "To Amount" (optional: the same amount). Departing from Kotlin,
  // which took both from "To Amount" (a transfer between currencies lost the sent amount; without that optional
  // column every transfer failed); an Amount of 0 (the app's export keeps transfers there) still falls back to it.
  const ownAmount = parseAmount(extractValue(row, f.amount), f.amount.metadata);
  const csvAmount = type === TransactionType.TRANSFER && (ownAmount == null || ownAmount === 0) ? toAmount : ownAmount;
  if (csvAmount == null) return null;
  const amount = Math.abs(csvAmount);
  // Cannot save transactions with zero amount
  if (amount <= 0) return null;

  const dateTime = parseDate(extractValue(row, f.date), f.date.metadata);
  if (dateTime == null) return null;

  const accountId = await context.account(
    parseAccount(extractValue(row, f.account), f.account.metadata),
    null,
    null,
    null,
    parseAccountCurrency(extractValue(row, f.accountCurrency), f.accountCurrency.metadata),
  );
  if (accountId == null) return null;

  const category = await context.category(
    parseCategory(extractValue(row, f.category), f.category.metadata),
    null,
    null,
    null,
  );

  checkDecimal(amount);
  checkDecimal(toAmount ?? amount);
  return {
    id: newTransactionId(),
    type,
    amount,
    accountId,
    toAccountId,
    toAmount: toAmount ?? amount,
    dateTime,
    dueDate: null,
    categoryId: category?.id ?? null,
    title: parseTitle(extractValue(row, f.title), f.title.metadata),
    // NOTE: Kotlin parses the description with `parseTitle` (same rule as `parseDescription`)
    description: parseTitle(extractValue(row, f.description), f.description.metadata),
  };
}
