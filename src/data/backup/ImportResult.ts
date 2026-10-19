import type { ImmutableList } from '@ivy/kotlin/collections';
import type { CSVRow } from './CSVRow';

export interface ImportResult {
  readonly rowsFound: number;
  readonly transactionsImported: number;
  readonly accountsImported: number;
  readonly categoriesImported: number;
  readonly failedRows: ImmutableList<CSVRow>;
}

export function ImportResult(p: ImportResult): ImportResult {
  return p;
}
