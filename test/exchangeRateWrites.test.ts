/**
 * Exchange rates are written only through `features/exchange-rates/data/exchangeRates.ts`, which announces the rates
 * amounts are converted with (`RATES_IN_USE_TABLE`): a write elsewhere wouldn't reload the screens that convert.
 * Clearing every table (logout) is fine: it also clears the accounts those screens read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '../src');
const OWNER = path.join(SRC, 'features/exchange-rates/data/exchangeRates.ts');
const WRITE =
  /\b(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+[`"]?exchange_rates\b/i;

function sources(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sources(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

describe('exchange rate writes', () => {
  it('only the exchange rates data module writes the table', () => {
    const writers = sources(SRC).filter((file) => file !== OWNER && WRITE.test(fs.readFileSync(file, 'utf8')));
    expect(writers.map((file) => path.relative(SRC, file))).toEqual([]);
  });
});
