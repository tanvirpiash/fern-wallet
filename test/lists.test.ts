/**
 * Every FlatList in `src/` sets `strictMode`: without it React Native 0.88's FlatList hands its cells a new
 * `renderItem` on each of its renders, so every mounted row renders again (a scroll that swaps Home's bar, a refetch).
 * With it a cell renders again only for a changed item or `renderItem` (the React Compiler makes `renderItem` new
 * whenever something it reads changes).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (e.name.endsWith('.tsx') && !e.name.endsWith('.test.tsx')) out.push(p);
  }
  return out;
}

describe('lists', () => {
  it('every FlatList sets strictMode', () => {
    const missing: string[] = [];
    let lists = 0;
    for (const file of sourceFiles(path.join(ROOT, 'src'))) {
      const text = fs.readFileSync(file, 'utf8');
      // JSX elements (a line starting with the tag), not types like `Ref<FlatList<Item>>`
      for (const match of text.matchAll(/^\s*<FlatList\b/gm)) {
        lists++;
        // the opening tag's props, up to the first `/>` or `>` that ends a line
        const tag = text.slice(match.index).match(/^\s*<FlatList\b[\s\S]*?(?:\/>|\n\s*>)/)?.[0] ?? '';
        if (!/\n\s*strictMode\n/.test(tag)) {
          missing.push(`${path.relative(ROOT, file)}:${text.slice(0, match.index).split('\n').length}`);
        }
      }
    }
    expect(missing).toEqual([]);
    expect(lists).toBeGreaterThan(10);
  });
});
