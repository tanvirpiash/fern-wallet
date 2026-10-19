export interface CSVRow {
  readonly index: number;
  readonly content: readonly string[];
}

export function CSVRow(p: CSVRow): CSVRow {
  return p;
}
