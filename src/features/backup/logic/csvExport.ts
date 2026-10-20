/**
 * The Ivy CSV export (Kotlin `ExportCsvUseCase`): one row per transaction with the columns of `CSV_COLUMNS`, values
 * escaped like Apache Commons `escapeCsv` (minus backslashes), amounts as `#,##0.00` (HALF_EVEN, English symbols),
 * dates as ISO local date-times in the device time zone, `\n` line ends; the file is UTF-16 with a BOM.
 *
 * Transactions are taken like the Kotlin domain mapping did (`TransactionMapper.toDomain`): a transaction is left out
 * when it has no date, its amount isn't > 0, its account is missing / deleted / has a blank name, or it's a transfer
 * without a valid, different destination account. Titles, descriptions and names are trimmed (blank = empty),
 * currencies trimmed + upper case (an account without one uses the base currency).
 */
import { DateTimeException, DateTimeFormatter, Instant, type LocalDateTime, ZoneId, ZoneOffset } from '@js-joda/core';
import { Decimal } from 'decimal.js';
import { File } from 'expo-file-system';
import { currencyCode } from '@ivy/core/money/currency';
import * as accountsTable from '@ivy/features/accounts/data/accounts';
import * as categoriesTable from '@ivy/features/categories/data/categories';
import { getBaseCurrency } from '@ivy/features/settings/logic/currency';
import * as transactionsTable from '@ivy/features/transactions/data/transactions';
import { type Transaction, TransactionType } from '@ivy/features/transactions/data/transactions';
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

/** Trimmed, null when blank (Kotlin `NotBlankTrimmedString`). */
function notBlankTrimmed(text: string | null): string | null {
  if (text == null) return null;
  const trimmed = text.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const isPositive = (value: number | null): value is number => value != null && value > 0 && Number.isFinite(value);

interface CsvAccount {
  readonly name: string;
  readonly currency: string;
}

/** Accounts as the Kotlin domain saw them: not deleted, non-blank (trimmed) name, currency or the base currency. */
async function loadAccounts(): Promise<{
  all: Map<string, CsvAccount>;
  byId: (id: string) => Promise<CsvAccount | null>;
}> {
  let base: Promise<string> | null = null;
  const baseCurrency = () => (base ??= getBaseCurrency());
  const toCsvAccount = async (account: accountsTable.Account | null): Promise<CsvAccount | null> => {
    if (account == null || account.isDeleted) return null;
    const name = notBlankTrimmed(account.name);
    if (name == null) return null;
    const currency = account.currency != null ? currencyCode(account.currency) : null;
    return { name, currency: currency ?? (await baseCurrency()) };
  };
  const all = new Map<string, CsvAccount>();
  for (const account of await accountsTable.findAll()) {
    const it = await toCsvAccount(account);
    if (it != null) all.set(account.id, it);
  }
  const byId = async (id: string): Promise<CsvAccount | null> =>
    all.get(id) ?? (await toCsvAccount(await accountsTable.findById(id)));
  return { all, byId };
}

async function loadCategoryNames(): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const category of await categoriesTable.findAll()) {
    const name = category.isDeleted ? null : notBlankTrimmed(category.name);
    if (name != null) names.set(category.id, name);
  }
  return names;
}

/** One CSV line's values (null = empty), or null when Kotlin's domain mapping dropped the transaction. */
async function csvValues(
  trn: Transaction,
  accounts: Awaited<ReturnType<typeof loadAccounts>>,
  categoryNames: ReadonlyMap<string, string>,
  zone: ZoneId,
): Promise<(string | null)[] | null> {
  if (trn.isDeleted) return null;
  const settled = trn.dateTime != null;
  const time = trn.dateTime ?? trn.dueDate;
  if (time == null) return null;
  const account = await accounts.byId(trn.accountId);
  if (account == null || !isPositive(trn.amount)) return null;

  const date = settled ? formatDate(time, zone) : null;
  const dueDate = !settled ? formatDate(time, zone) : null;
  const title = notBlankTrimmed(trn.title);
  const description = notBlankTrimmed(trn.description);
  const category = trn.categoryId != null ? (categoryNames.get(trn.categoryId) ?? null) : null;
  const accountName = accounts.all.get(trn.accountId)?.name ?? null;

  switch (trn.type) {
    case TransactionType.INCOME:
    case TransactionType.EXPENSE:
      return [
        date,
        title,
        category,
        accountName,
        formatCsvNumber(trn.amount),
        account.currency,
        trn.type,
        null,
        null,
        null,
        null,
        null,
        description,
        dueDate,
        trn.id,
      ];
    case TransactionType.TRANSFER: {
      const toAccountId = trn.toAccountId;
      if (toAccountId == null || toAccountId === trn.accountId) return null;
      const toAccount = await accounts.byId(toAccountId);
      if (toAccount == null) return null;
      const receiveAmount = isPositive(trn.toAmount) ? trn.toAmount : trn.amount;
      return [
        date,
        title,
        category,
        accountName,
        formatCsvNumber(0),
        account.currency,
        trn.type,
        formatCsvNumber(trn.amount),
        account.currency,
        accounts.all.get(toAccountId)?.name ?? null,
        formatCsvNumber(receiveAmount),
        toAccount.currency,
        description,
        dueDate,
        trn.id,
      ];
    }
    default:
      return null;
  }
}

/**
 * The Ivy CSV text of `transactions` (default: every transaction, newest first). `zone` = the time zone of the
 * dates (the device's).
 */
export async function exportCsv(
  transactions?: readonly Transaction[],
  zone: ZoneId = ZoneId.systemDefault(),
): Promise<string> {
  const trns = transactions ?? (await transactionsTable.findAll());
  const accounts = await loadAccounts();
  const categoryNames = await loadCategoryNames();

  let out = CSV_COLUMNS.join(CSV_SEPARATOR) + NEWLINE;
  for (const trn of trns) {
    const values = await csvValues(trn, accounts, categoryNames, zone);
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
