/** Every English text is used somewhere: a key no code refers to is a leftover (delete it with the code that used it). */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@fern/core/i18n/en';

const SRC = path.resolve(import.meta.dirname, '../src');
const EN_FILE = path.join(SRC, 'core/i18n/en.ts');

function sources(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sources(p, out);
    else if (/\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && p !== EN_FILE) out.push(p);
  }
  return out;
}

describe('English texts', () => {
  it("every key is referenced by the app (as a quoted literal: t('key'), a key union, …)", () => {
    const code = sources(SRC)
      .map((f) => fs.readFileSync(f, 'utf8'))
      .join('\n');
    const unused = Object.keys(en).filter((key) => !new RegExp(`['"\`]${key}['"\`]`).test(code));
    expect(unused).toEqual([]);
  });
});
