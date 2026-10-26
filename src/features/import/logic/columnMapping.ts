/**
 * Manual CSV import: which CSV column feeds which transaction field, plus per-field metadata (amount multiplier,
 * type keywords, date order) and how well a column's sample values parse (Kotlin `CSVState`).
 */

/** One parsed CSV row (values already trimmed by the CSV screen). */
export interface CsvRow {
  readonly values: readonly string[];
}

export interface ColumnMapping<M> {
  /** the field's name in the app */
  readonly appColumn: string;
  readonly helpInfo: string;
  /** the mapped column's header ('' = not mapped) */
  readonly name: string;
  /** the mapped column (-1 = not mapped) */
  readonly index: number;
  readonly metadata: M;
  readonly required: boolean;
}

export interface MappingStatus {
  readonly sampleValues: readonly string[];
  readonly success: boolean;
}

/** Which texts in the type column mean income / expense / transfer (`contains`, ignoring case). */
export interface TrnTypeMetadata {
  readonly income: string;
  readonly expense: string;
  readonly transfer: string | null;
}

export enum DateMetadata {
  MonthFirst = 'MonthFirst',
  DateFirst = 'DateFirst',
}

export interface ColumnMappings {
  readonly amount: ColumnMapping<number>;
  readonly type: ColumnMapping<TrnTypeMetadata>;
  readonly date: ColumnMapping<DateMetadata>;
  readonly account: ColumnMapping<void>;
  readonly accountCurrency: ColumnMapping<void>;
  readonly toAccount: ColumnMapping<void>;
  readonly toAccountCurrency: ColumnMapping<void>;
  readonly toAmount: ColumnMapping<number>;
  readonly category: ColumnMapping<void>;
  readonly title: ColumnMapping<void>;
  readonly description: ColumnMapping<void>;
}

export type MappingField = keyof ColumnMappings;

/** `"""…""".trimIndent()` */
function trimIndent(s: string): string {
  const lines = s.split('\n');
  if (lines.length > 0 && lines[0].trim() === '') lines.shift();
  if (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  const indents = lines.filter((l) => l.trim() !== '').map((l) => l.length - l.trimStart().length);
  const minIndent = indents.length > 0 ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(minIndent)).join('\n');
}

function column<M>(appColumn: string, helpInfo: string, required: boolean, metadata: M): ColumnMapping<M> {
  return { appColumn, helpInfo, name: '', index: -1, metadata, required };
}

/** Nothing mapped yet (Kotlin `CSVViewModel`'s initial mappings, texts verbatim). */
export const INITIAL_MAPPINGS: ColumnMappings = {
  amount: column(
    'Amount',
    'The amount of the transactions, a positive number. Negative numbers will be made positive.',
    true,
    1,
  ),
  type: column<TrnTypeMetadata>(
    'Transaction Type',
    trimIndent(`
                Select the column that determines the transaction type.
                The type of the transaction. Can be Income, Expense or a Transfer.
                If the type is determined by the transaction's amount -> simply select the
                amount column and we'll do our best to match it automatically.
            `),
    true,
    { income: '', expense: '', transfer: null },
  ),
  date: column(
    'Date',
    trimIndent(`
                The date of the transaction. To help us parse it just tell us
                whether the Date or the Month comes first.
            `),
    true,
    DateMetadata.DateFirst,
  ),
  account: column<void>('Account', 'The account of the transaction.', true, undefined),
  accountCurrency: column<void>(
    'Account Currency',
    trimIndent(`
                The currency of the account that made the transaction.
                In Fern Wallet, transactions don't have a currency but inherit
                the ones from their account.
            `),
    false,
    undefined,
  ),
  toAccount: column<void>(
    'To Account',
    trimIndent(`
                The account receiving the transfer.
                If you skip it, transfers won't be imported.
            `),
    false,
    undefined,
  ),
  toAccountCurrency: column<void>(
    'To Account Currency',
    trimIndent(`
                The currency of the account that receives the transfer.
                Skip it if there's no such.
            `),
    false,
    undefined,
  ),
  toAmount: column(
    'To Amount',
    trimIndent(`
                The amount that the "To Account" will receive".
                Skip it if there's no such.
            `),
    false,
    1,
  ),
  category: column<void>('Category', 'The category of the transaction.', false, undefined),
  title: column<void>('Title', 'The title of the transaction.', false, undefined),
  description: column<void>('Description', 'The description of the transaction.', false, undefined),
};
