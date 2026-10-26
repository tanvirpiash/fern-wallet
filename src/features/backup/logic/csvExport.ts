/**
 * The CSV export (Kotlin `ExportCsvUseCase`): one row per transaction with the columns of `CSV_COLUMNS`, values
 * escaped like Apache Commons `escapeCsv` (minus backslashes), amounts grouped with English symbols in the
 * currency's own decimals (`formatCsvNumber`), dates as ISO local date-times in the app zone (`zone()` of
 * `@fern/core/time/clock`; a wall clock that occurs twice there gets its offset: `formatDate`), `\n` line ends; the
 * file is UTF-16 with a BOM.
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
import { decimalPlaces, isCryptoCurrency } from '@fern/core/money/currency';
import { zone as appZone } from '@fern/core/time/clock';
import { validAccountsById, type ValidAccount } from '@fern/features/accounts/logic/accounts';
import { findAllCategories } from '@fern/features/categories/logic/categories';
import * as transactionsTable from '@fern/features/transactions/data/transactions';
import { type Transaction, TransactionType } from '@fern/features/transactions/data/transactions';
import { toRepositoryForm } from '@fern/features/transactions/logic/transactionRules';
import { encodeUtf16 } from './textEncoding';
import { yieldToUi } from '@fern/core/scheduling';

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

/**
 * An amount in `currency`'s own decimals (`decimalPlaces`; user decision 2026-10-25 — Kotlin wrote `#,##0.00` for
 * every currency): grouped with English symbols, HALF_EVEN on the double's shortest decimal form. A fiat currency
 * keeps exactly its decimals (JPY "1,500", USD "1,500.00", KWD "1.234"); crypto drops trailing zeros ("0.00012345",
 * "1,500").
 */
export function formatCsvNumber(value: number, currency: string): string {
  if (Number.isNaN(value)) return 'NaN';
  if (!Number.isFinite(value)) return (value < 0 ? '-' : '') + '∞';
  const decimals = decimalPlaces(currency);
  const decimal = new Decimal(value);
  const fixed = decimal.abs().toDecimalPlaces(decimals, Decimal.ROUND_HALF_EVEN).toFixed(decimals);
  const [intPart = '', fracPart = ''] = fixed.split('.');
  const fraction = isCryptoCurrency(currency) ? fracPart.replace(/0+$/, '') : fracPart;
  const digits = intPart.replace(/^0+/, '') || '0';
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${decimal.isNegative() ? '-' : ''}${grouped}${fraction !== '' ? `.${fraction}` : ''}`;
}

/** Kotlin `INSTANT_MAX_SAFE` / `INSTANT_MIN_SAFE`: the JS `Date` range minus 10 years (`StandardTimeConverter`). */
const SAFE_OFFSET_SECONDS = 365 * 10 * 24 * 60 * 60;
const INSTANT_MAX_SAFE = Instant.ofEpochMilli(8_640_000_000_000_000).minusSeconds(SAFE_OFFSET_SECONDS);
const INSTANT_MIN_SAFE = Instant.ofEpochMilli(-8_640_000_000_000_000).plusSeconds(SAFE_OFFSET_SECONDS);

/**
 * `timeConverter.toLocalDateTime(instant).format(ISO_LOCAL_DATE_TIME)`. A wall clock that occurs twice in `zone`
 * (the repeated hour when clocks go back) gets its UTC offset appended ("2024-11-03T01:30:00-07:00" /
 * "…-08:00"; user decision 2026-10-25 — without it the second 01:30 re-imported as the first), so the Fern importers
 * read it back as that moment; every other date stays a plain wall clock that other apps read too.
 */
function formatDate(instant: Instant, zone: ZoneId): string {
  let local: LocalDateTime;
  let offset: ZoneOffset | null = null;
  try {
    const zoned = instant.atZone(zone);
    local = zoned.toLocalDateTime();
    if (zone.rules().validOffsets(local).length > 1) offset = zoned.offset();
  } catch (e) {
    if (!(e instanceof DateTimeException)) throw e;
    local = (instant.compareTo(Instant.EPOCH) > 0 ? INSTANT_MAX_SAFE : INSTANT_MIN_SAFE)
      .atZone(ZoneOffset.UTC)
      .toLocalDateTime();
  }
  const text = local.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);
  if (offset == null) return text;
  return text + (offset.totalSeconds() === 0 ? '+00:00' : offset.id());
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
        formatCsvNumber(row.amount, account.currency),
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
        formatCsvNumber(0, account.currency),
        account.currency,
        row.type,
        formatCsvNumber(row.amount, account.currency),
        account.currency,
        toAccount.name,
        formatCsvNumber(row.toAmount!, toAccount.currency),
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
 * The CSV text of `transactions` (default: every transaction, newest first). `zone` = the time zone of the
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
 * Writes the CSV of `transactions` (default: all) to `fileUri` in UTF-16 with a BOM (like the Kotlin app). Returns false
 * when the file couldn't be written (Kotlin ignored it and shared the file anyway).
 */
export async function exportCsvToFile(fileUri: string, transactions?: readonly Transaction[]): Promise<boolean> {
  const csv = await exportCsv(transactions);
  await yieldToUi();
  try {
    const file = new File(fileUri);
    if (!file.exists) file.create({ intermediates: true });
    await file.write(encodeUtf16(csv));
    return true;
  } catch (e) {
    console.warn('[csv] export write failed', e);
    return false;
  }
}
