#!/usr/bin/env node
/**
 * Builds docs/porting/PKGMAP.tsv: every Kotlin source file -> its TypeScript counterpart.
 * Rule: `package com.ivy.a.b` + `Foo.kt` -> `src/a/b/Foo.ts` (`.tsx` when the file declares @Composable).
 * Tests: `src/test/...FooTest.kt` -> `src/a/b/FooTest.test.ts`.
 *   node scripts/gen-pkgmap.mjs [path-to-kotlin-project]
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.resolve(process.argv[2] ?? path.join(ROOT, '..'));

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      ['build', 'node_modules', '.gradle', '.idea', 'buildSrc', 'ci-actions', 'docs', 'fern-wallet-expo'].includes(
        e.name,
      ) ||
      e.name.startsWith('.')
    )
      continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.kt')) out.push(p);
  }
  return out;
}

const rows = [];
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  const m = /^(.*?)\/src\/(main|test|androidTest)\//.exec(rel);
  if (!m) continue;
  const module = m[1];
  const kind = m[2];
  const text = fs.readFileSync(file, 'utf8');
  const pkg = /^package\s+([\w.]+)/m.exec(text)?.[1] ?? '';
  const pkgPath = pkg.replace(/^com\.ivy\.?/, '').replace(/\./g, '/');
  const base = path.basename(file, '.kt');
  const isUi = /@Composable/.test(text);
  const ext = kind === 'main' ? (isUi ? '.tsx' : '.ts') : isUi ? '.test.tsx' : '.test.ts';
  const ts = path.join('src', pkgPath, base + ext);
  const lines = text.split('\n').length;
  rows.push([kind, module, rel, ts, lines]);
}
rows.sort((a, b) => (a[0] + a[2]).localeCompare(b[0] + b[2]));

// collisions
const seen = new Map();
for (const r of rows) {
  if (seen.has(r[3])) console.warn(`COLLISION: ${r[3]} <- ${seen.get(r[3])} & ${r[2]}`);
  seen.set(r[3], r[2]);
}
fs.writeFileSync(
  path.join(ROOT, 'docs/porting/PKGMAP.tsv'),
  'kind\tmodule\tkotlin\ttypescript\tlines\n' + rows.map((r) => r.join('\t')).join('\n') + '\n',
);
const main = rows.filter((r) => r[0] === 'main');
console.log(
  `main: ${main.length} files / ${main.reduce((s, r) => s + r[4], 0)} lines; tests: ${rows.length - main.length} files`,
);
