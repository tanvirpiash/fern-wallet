/**
 * Every row of every app table as sorted JSON lines (raw column values: booleans 0/1, dates as epoch millis), for
 * comparing the database after two runs exactly.
 */
import { queryAll } from '@fern/core/db/database';

export const APP_TABLES = [
  'accounts',
  'transactions',
  'categories',
  'settings',
  'planned_payment_rules',
  'users',
  'exchange_rates',
  'budgets',
  'loans',
  'loan_records',
  'tags',
  'tags_association',
] as const;

export type TableDump = Record<string, string[]>;

/** The rows `after` added / removed compared with `before`, per changed table. */
export function tableChanges(
  before: TableDump,
  after: TableDump,
): Record<string, { added: string[]; removed: string[] }> {
  const out: Record<string, { added: string[]; removed: string[] }> = {};
  for (const table of APP_TABLES) {
    const was = new Set(before[table] ?? []);
    const is = new Set(after[table] ?? []);
    const added = (after[table] ?? []).filter((it) => !was.has(it));
    const removed = (before[table] ?? []).filter((it) => !is.has(it));
    if (added.length > 0 || removed.length > 0) out[table] = { added, removed };
  }
  return out;
}

export async function dumpTables(): Promise<TableDump> {
  const out: TableDump = {};
  for (const table of APP_TABLES) {
    const rows = await queryAll(`SELECT * FROM ${table}`);
    out[table] = rows.map((row) => JSON.stringify(row)).sort();
  }
  return out;
}
