/**
 * Manual CSV import state (Kotlin `CSVViewModel`): the picked file's rows, the column mappings and the import's
 * progress / result. It's a module store like the Kotlin activity-scoped ViewModel: leaving the screen keeps the file
 * and the mappings (finishing an import clears the file; the mappings stay).
 */
import { create } from 'zustand';
import { detectCsvSeparator, parseCsv } from '@fern/core/csv/opencsv';
import { EMPTY_IMPORT_RESULT, type ImportResult } from '@fern/features/backup/logic/importResult';
import type { Charset } from '@fern/features/backup/logic/textEncoding';
import { DateMetadata, INITIAL_MAPPINGS, type ColumnMappings, type CsvRow, type MappingField } from './columnMapping';
import { fileDayMonthOrder } from './csvDates';
import { importMappedCsv } from './csvImporter';
import { discardPickedCopy } from '@fern/core/files';
import { readFileBytes, textLines } from './importFile';
import { actionFailed } from '@fern/core/failures';

export type CsvImportStatus =
  | { readonly _tag: 'Idle' }
  | { readonly _tag: 'Processing'; readonly percent: number }
  | { readonly _tag: 'Result'; readonly importResult: ImportResult };

export interface CsvImportState {
  readonly status: CsvImportStatus;
  /** the header row */
  readonly columns: CsvRow | null;
  /** every row, the header first */
  readonly csv: readonly CsvRow[] | null;
  readonly mappings: ColumnMappings;
}

const IDLE: CsvImportStatus = { _tag: 'Idle' };

export const useCsvImport = create<CsvImportState>(() => ({
  status: IDLE,
  columns: null,
  csv: null,
  mappings: INITIAL_MAPPINGS,
}));

/**
 * Reads the picked file (tab-separated files with tabs). A file with fewer than 3 columns is read again as
 * `;`-separated (`,` → space, `;` → `,`).
 * Values are trimmed.
 */
export async function filePicked(uri: string): Promise<void> {
  const bytes = await readFileBytes(uri);
  discardPickedCopy(uri);
  readCsv(bytes, false);
  const columnsSize = useCsvImport.getState().columns?.values.length ?? null;
  if (columnsSize != null && columnsSize < 3) readCsv(bytes, true);
  const csv = useCsvImport.getState().csv;
  useCsvImport.setState({
    csv: csv != null ? csv.map((row) => ({ values: row.values.map((it) => it.trim()) })) : null,
  });
}

function readCsv(bytes: Uint8Array | null, normalizeCsv: boolean): void {
  try {
    const csv = bytes != null ? processFile(bytes, normalizeCsv) : null;
    useCsvImport.setState({ csv, columns: csv?.[0] ?? null });
  } catch (e) {
    console.error(e);
  }
}

/** UTF-8 first; a file that doesn't parse is read again as UTF-16. */
function processFile(bytes: Uint8Array, normalizeCsv: boolean, charset: Charset = 'UTF-8'): CsvRow[] | null {
  try {
    const fileContent = textLines(bytes, charset);
    if (fileContent == null) return null;
    const finalCsv = normalizeCsv ? fileContent.replaceAll(',', ' ').replaceAll(';', ',') : fileContent;
    // a tab-separated file is read with tabs (NOTE: Kotlin only knew `,` and the `;` rewrite above)
    const separator = !normalizeCsv && detectCsvSeparator(fileContent) === '\t' ? '\t' : ',';
    const parsed = parseCsv(finalCsv, 0, separator).map((values) => ({ values }));
    return parsed.length > 0 ? parsed : null;
  } catch {
    return charset !== 'UTF-16' ? processFile(bytes, normalizeCsv, 'UTF-16') : null;
  }
}

/**
 * Maps `field` to the CSV column `index` (header `name`). Mapping the date column also picks its day / month order
 * from the column's values (else the device locale's); the user can still change it.
 */
export function mapColumn(field: MappingField, index: number, name: string): void {
  const { mappings, csv } = useCsvImport.getState();
  if (field === 'date') {
    const order = fileDayMonthOrder((csv ?? []).slice(1).map((row) => row.values[index] ?? null));
    const metadata = order === 'monthFirst' ? DateMetadata.MonthFirst : DateMetadata.DateFirst;
    useCsvImport.setState({ mappings: { ...mappings, date: { ...mappings.date, index, name, metadata } } });
    return;
  }
  useCsvImport.setState({ mappings: { ...mappings, [field]: { ...mappings[field], index, name } } });
}

/** Changes a field's metadata (amount multiplier, type keywords, date order). */
export function setMetadata<F extends 'amount' | 'toAmount' | 'type' | 'date'>(
  field: F,
  metadata: ColumnMappings[F]['metadata'],
): void {
  const { mappings } = useCsvImport.getState();
  useCsvImport.setState({ mappings: { ...mappings, [field]: { ...mappings[field], metadata } } });
}

/**
 * Imports the rows with the current mappings, reporting the progress; ends on the result. A failing import (nothing
 * is saved then) ends on an empty result instead of leaving the progress spinning. A second tap while one runs does
 * nothing (it would import every row again): the status turns to Processing before the first await.
 */
export async function continueImport(): Promise<void> {
  const { csv, mappings, status } = useCsvImport.getState();
  if (csv == null || status._tag === 'Processing') return;
  useCsvImport.setState({ status: { _tag: 'Processing', percent: 0 } });
  let importResult: ImportResult;
  try {
    importResult = await importMappedCsv(csv, mappings, (progressPercent) =>
      useCsvImport.setState({ status: { _tag: 'Processing', percent: Math.round(progressPercent * 100) } }),
    );
  } catch (e) {
    // shown, not only logged: the empty result alone read like an empty file
    actionFailed('CSV import')(e);
    importResult = EMPTY_IMPORT_RESULT;
  }
  useCsvImport.setState({ status: { _tag: 'Result', importResult } });
}

/** Back from the result to the mapping. */
export function showMapping(): void {
  useCsvImport.setState({ status: IDLE });
}

/** Whether the finished import imported any transaction. */
export function importSucceeded(): boolean {
  const { status } = useCsvImport.getState();
  return status._tag === 'Result' ? status.importResult.transactionsImported > 0 : false;
}

/** After the result: forgets the file (the mappings stay). */
export function clearFile(): void {
  useCsvImport.setState({ status: IDLE, csv: null, columns: null });
}
