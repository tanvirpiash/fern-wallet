/**
 * The Ivy CSV export (Kotlin `ExportCsvUseCase`): one row per transaction with the columns of `CSV_COLUMNS`, values
 * escaped like Apache Commons `escapeCsv` (minus backslashes), amounts as `#,##0.00` (HALF_EVEN, English symbols),
 * dates as ISO local date-times in the app zone (`zone()` of `@ivy/core/time/clock`), `\n` line ends; the file is UTF-16 with a BOM.
 *
 * Transactions are taken like the Kotlin domain mapping did (`TransactionMapper.toDomain`, i.e.
 * `transactionRules.toRepositoryForm`): a transaction is left out when it has no date, its amount isn't > 0, its
 * account is missing / deleted / has a blank name, or it's a transfer without a valid, different destination account.
 * Titles, descriptions and names are trimmed (blank = empty), currencies trimmed + upper case (an account without one
 * uses the base currency: `findAllAccounts`); categories as `findAllCategories` lists them.
 */
import {
  DateTimeException,
  DateTimeFormatter,
  Instant,
  type LocalDateTime,
  type ZoneId,
  ZoneOffset,
} from '@js-joda/core';
import { Decimal } from 'decimal.js';
import { File } from 'expo-file-system';
import { zone as appZone } from '@ivy/core/time/clock';
import { validAccountsById, type ValidAccount } from '@ivy/features/accounts/logic/accounts';
import { findAllCategories } from '@ivy/features/categories/logic/categories';
import * as transactionsTable from '@ivy/features/transactions/data/transactions';
import { type Transaction, TransactionType } from '@ivy/features/transactions/data/transactions';
import { toRepositoryForm } from '@ivy/features/transactions/logic/transactionRules';
import { encodeUtf16 } from './textEncoding';

export const CSV_COLUMNS: readonly string[] = [
  'Date',
  'Title',
  'Category',
  'Account',
  'Amount',
  'Currency',
  'Type',
  'Transfer Amount',
  'Transfer Currency',
  'To Account',
  'Receive Amount',
  'Receive Currency',
  'Description',
  'Due Date',
  'ID',
];

const CSV_SEPARATOR = ',';
const NEWLINE = '\n';

/** `DecimalFormat("#,##0.00")` with English symbols (HALF_EVEN on the double's shortest decimal form). */
export function formatCsvNumber(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (!Number.isFinite(value)) return (value < 0 ? '-' : '') + '∞';
  const decimal = new Decimal(value);
  const [intPart, fracPart] = decimal.abs().toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN).toFixed(2).split('.');
  const digits = intPart.replace(/^0+/, '') || '0';
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${decimal.isNegative() ? '-' : ''}${grouped}.${fracPart}`;
}

/** Kotlin `INSTANT_MAX_SAFE` / `INSTANT_MIN_SAFE`: the JS `Date` range minus 10 years (`StandardTimeConverter`). */
const SAFE_OFFSET_SECONDS = 365 * 10 * 24 * 60 * 60;
const INSTANT_MAX_SAFE = Instant.ofEpochMilli(8_640_000_000_000_000).minusSeconds(SAFE_OFFSET_SECONDS);
const INSTANT_MIN_SAFE = Instant.ofEpochMilli(-8_640_000_000_000_000).plusSeconds(SAFE_OFFSET_SECONDS);

/** `timeConverter.toLocalDateTime(instant).format(ISO_LOCAL_DATE_TIME)` */
function formatDate(instant: Instant, zone: ZoneId): string {
  let local: LocalDateTime;
  try {
    local = instant.atZone(zone).toLocalDateTime();
  } catch (e) {
    if (!(e instanceof DateTimeException)) throw e;
    local = (instant.compareTo(Instant.EPOCH) > 0 ? INSTANT_MAX_SAFE : INSTANT_MIN_SAFE)
      .atZone(ZoneOffset.UTC)
      .toLocalDateTime();
  }
  return local.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
}

/** Apache Commons `StringEscapeUtils.escapeCsv`, then every backslash removed. */
function escapeCsvValue(value: string): string {
  const escaped = /[,"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  return escaped.replaceAll('\\', '');
}

/** One CSV line's values (null = empty), or null when Kotlin's domain mapping dropped the transaction. */
function csvValues(
  trn: Transaction,
  accounts: ReadonlyMap<string, ValidAccount>,
  categoryNames: ReadonlyMap<string, string>,
  zone: ZoneId,
): (string | null)[] | null {
  const row = toRepositoryForm(trn, (id) => accounts.has(id));
  if (row == null) return null;
  const account = accounts.get(row.accountId)!;
  const settled = row.dateTime != null;
  const time = (row.dateTime ?? row.dueDate)!;
  const date = settled ? formatDate(time, zone) : null;
  const dueDate = !settled ? formatDate(time, zone) : null;
  const category = row.categoryId != null ? (categoryNames.get(row.categoryId) ?? null) : null;

  switch (row.type) {
    case TransactionType.INCOME:
    case TransactionType.EXPENSE:
      return [
        date,
        row.title,
        category,
        account.name,
        formatCsvNumber(row.amount),
        account.currency,
        row.type,
        null,
        null,
        null,
        null,
        null,
        row.description,
        dueDate,
        row.id,
      ];
    case TransactionType.TRANSFER: {
      const toAccount = accounts.get(row.toAccountId!)!;
      return [
        date,
        row.title,
        category,
        account.name,
        formatCsvNumber(0),
        account.currency,
        row.type,
        formatCsvNumber(row.amount),
        account.currency,
        toAccount.name,
        formatCsvNumber(row.toAmount!),
        toAccount.currency,
        row.description,
        dueDate,
        row.id,
      ];
    }
    default:
      return null;
  }
}

/**
 * The Ivy CSV text of `transactions` (default: every transaction, newest first). `zone` = the time zone of the
 * dates (the app's).
 */
export async function exportCsv(transactions?: readonly Transaction[], zone: ZoneId = appZone()): Promise<string> {
  const trns = transactions ?? (await transactionsTable.findAll());
  const accounts = await validAccountsById();
  const categoryNames = new Map((await findAllCategories()).map((it) => [it.id, it.name]));

  let out = CSV_COLUMNS.join(CSV_SEPARATOR) + NEWLINE;
  for (const trn of trns) {
    const values = csvValues(trn, accounts, categoryNames, zone);
    if (values == null) continue;
    out += values.map((it) => (it != null ? escapeCsvValue(it) : '')).join(CSV_SEPARATOR) + NEWLINE;
  }
  return out;
}

/**
 * Writes the CSV of `transactions` (default: all) to `fileUri` in UTF-16 with a BOM (like Ivy Wallet). Returns false
 * when the file couldn't be written (Kotlin ignored it and shared the file anyway).
 */
export async function exportCsvToFile(fileUri: string, transactions?: readonly Transaction[]): Promise<boolean> {
  const csv = await exportCsv(transactions);
  try {
    const file = new File(fileUri);
    if (!file.exists) file.create({ intermediates: true });
    file.writeSync(encodeUtf16(csv));
    return true;
  } catch (e) {
    console.warn('[csv] export write failed', e);
    return false;
  }
}
