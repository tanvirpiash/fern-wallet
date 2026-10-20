#!/usr/bin/env node
/**
 * Builds docs/porting/PKGMAP.tsv: every Kotlin source file -> its TypeScript counterpart.
 * Rule: `package com.ivy.a.b` + `Foo.kt` -> `src/a/b/Foo.ts` (`.tsx` when the file declares @Composable).
 * Tests: `src/test/...FooTest.kt` -> `src/a/b/FooTest.test.ts`; test-only helpers (no test cases, e.g. `ArbAccountEntity.kt`)
 * keep the plain name (`src/a/b/ArbAccountEntity.ts`) so vitest doesn't collect them as empty suites.
 *   bun scripts/gen-pkgmap.mjs [path-to-kotlin-project]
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

// Kotlin modules deliberately not ported (user decisions, see docs/porting/STATUS.md).
const DROPPED_MODULES = new Set([
  'feature/poll/impl', // poll dropped 2026-10-19: no Firestore backend, the only entry (vote card) expired 2025-07-28
  'feature/poll/public',
  'feature/contributors', // 2026-10-19: showed Ivy's GitHub contributors (no Ivy links in Fern)
  'feature/releases', // 2026-10-19: showed Ivy's GitHub releases
  'widget/add-transaction', // 2026-10-20: home-screen widgets removed (user decision)
  'widget/balance',
  'widget/shared-base',
]);

// Kotlin files replaced by Expo Router (user decision 2026-10-19): the app's own back stack and nav graph are not
// ported; see docs/porting/PORTING.md "Navigation → Expo Router" (src/app/*, src/navigation/routing.tsx).
const REPLACED_BY_EXPO_ROUTER = new Set([
  'app/src/main/java/com/ivy/IvyNavGraph.kt',
  'shared/ui/navigation/src/main/java/com/ivy/navigation/Navigation.kt',
  'shared/ui/navigation/src/main/java/com/ivy/navigation/NavigationRoot.kt',
  'shared/ui/navigation/src/main/java/com/ivy/navigation/Screen.kt',
]);

const rows = [];
for (const file of walk(SRC)) {
  const rel = path.relative(SRC, file);
  const m = /^(.*?)\/src\/(main|test|androidTest)\//.exec(rel);
  if (!m) continue;
  const module = m[1];
  if (DROPPED_MODULES.has(module)) continue;
  const kind = m[2];
  const text = fs.readFileSync(file, 'utf8');
  const pkg = /^package\s+([\w.]+)/m.exec(text)?.[1] ?? '';
  const pkgPath = pkg.replace(/^com\.ivy\.?/, '').replace(/\./g, '/');
  const base = path.basename(file, '.kt');
  // Paparazzi screenshot tests snapshot the legacy Compose UI, which is not ported (Fresh UI decision, iteration 5).
  if (kind !== 'main' && /Paparazzi/.test(text)) continue;
  const isUi = /@Composable/.test(text);
  const isTestHelper =
    kind !== 'main' && !/@Test\b|: (FreeSpec|StringSpec|FunSpec|BehaviorSpec|DescribeSpec)\(/.test(text);
  const ext = kind === 'main' || isTestHelper ? (isUi ? '.tsx' : '.ts') : isUi ? '.test.tsx' : '.test.ts';
  let ts = path.join('src', pkgPath, base + ext);
  // keep the extension the port actually uses (e.g. a non-@Composable Kotlin file that became a .tsx component)
  const alt = ts.endsWith('x') ? ts.slice(0, -1) : ts + 'x';
  if (!fs.existsSync(path.join(ROOT, ts)) && fs.existsSync(path.join(ROOT, alt))) ts = alt;
  const lines = text.split('\n').length;
  // status: `ported`, `fresh-ui` (a @Composable UI file or a legacy design-system file (`com.ivy.design.*`) with no TS
  // counterpart: the legacy UI was deleted in iteration 6, screens are designed fresh in src/fern, see
  // docs/porting/STATUS.md "Fresh UI"), `expo-router` (navigation replaced, see above), or `missing` (a gap to look at).
  const isDesign = pkg === 'com.ivy.design' || pkg.startsWith('com.ivy.design.');
  const status = REPLACED_BY_EXPO_ROUTER.has(rel)
    ? 'expo-router'
    : fs.existsSync(path.join(ROOT, ts))
      ? 'ported'
      : isUi || isDesign
        ? 'fresh-ui'
        : 'missing';
  rows.push([kind, module, rel, ts, lines, status]);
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
  'kind\tmodule\tkotlin\ttypescript\tlines\tstatus\n' + rows.map((r) => r.join('\t')).join('\n') + '\n',
);
const main = rows.filter((r) => r[0] === 'main');
const count = (st) => rows.filter((r) => r[5] === st).length;
console.log(
  `ported: ${count('ported')}, fresh-ui: ${count('fresh-ui')}, expo-router: ${count('expo-router')}, missing: ${count('missing')}`,
);
for (const r of rows.filter((r) => r[5] === 'missing')) console.log(`  missing: ${r[3]} <- ${r[2]}`);
console.log(
  `main: ${main.length} files / ${main.reduce((s, r) => s + r[4], 0)} lines; tests: ${rows.length - main.length} files`,
);
