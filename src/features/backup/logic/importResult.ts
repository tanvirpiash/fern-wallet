/** The outcome of an import (Ivy backup or CSV file): counts plus the CSV rows that couldn't be imported. */

/** A CSV row that couldn't be imported: its index and values. */
export interface FailedRow {
  readonly index: number;
  readonly content: readonly string[];
}

export interface ImportResult {
  readonly rowsFound: number;
  readonly transactionsImported: number;
  readonly accountsImported: number;
  readonly categoriesImported: number;
  readonly failedRows: readonly FailedRow[];
  /** CSV imports: rows skipped because their transaction is already in the wallet (or earlier in the file) */
  readonly duplicateRows?: readonly FailedRow[];
  /** backup imports: transactions the wallet already had exactly like that (not imported again) */
  readonly unchangedRows?: number;
}

/**
 * Nothing new was imported, but the file had rows — all of them already in the wallet (the same file imported
 * again): not a failure.
 */
export function isAlreadyUpToDate(result: ImportResult): boolean {
  return (
    result.transactionsImported === 0 &&
    result.accountsImported === 0 &&
    result.categoriesImported === 0 &&
    result.failedRows.length === 0 &&
    (result.duplicateRows?.length ?? 0) + (result.unchangedRows ?? 0) > 0
  );
}

/** Nothing imported (unreadable or invalid file). */
export const EMPTY_IMPORT_RESULT: ImportResult = {
  rowsFound: 0,
  transactionsImported: 0,
  accountsImported: 0,
  categoriesImported: 0,
  failedRows: [],
};
