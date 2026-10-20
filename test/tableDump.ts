/**
 * Every row of every app table as sorted JSON lines (raw column values: booleans 0/1, dates as epoch millis), for
 * comparing the database after two runs exactly.
 */
import { queryAll } from '@ivy/core/db/database';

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

export async function dumpTables(): Promise<TableDump> {
  const out: TableDump = {};
  for (const table of APP_TABLES) {
    const rows = await queryAll(`SELECT * FROM ${table}`);
    out[table] = rows.map((row) => JSON.stringify(row)).sort();
  }
  return out;
}
