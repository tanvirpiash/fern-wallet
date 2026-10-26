#!/usr/bin/env node
/**
 * Copies the Kotlin project's bitmap drawables the app uses (the `require('…/assets/drawable/<file>')` calls in
 * `src/`, e.g. the import-source logos) to `assets/drawable/`. Category / account icons are Lucide glyphs
 * (`src/fern/ui/itemIcons.ts`), so no vector drawables are generated any more.
 *
 *   bun scripts/gen-resources.mjs [path-to-kotlin-project]   (default: KOTLIN_APP_DIR, else the `kotlin-reference` link)
 *
 * Resource precedence mirrors the Android resource merger: a module overrides the modules it
 * depends on. Order in MODULE_PRIORITY is lowest -> highest.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const LINK = path.join(ROOT, 'kotlin-reference');
const kotlinDir = process.argv[2] ?? process.env.KOTLIN_APP_DIR ?? (fs.existsSync(LINK) ? LINK : null);
if (!kotlinDir)
  throw new Error('usage: bun scripts/gen-resources.mjs <path-to-kotlin-project> (or create kotlin-reference/)');
const SRC = path.resolve(kotlinDir);
const OUT_ASSETS = path.join(ROOT, 'assets');

const MODULE_PRIORITY = ['shared/ui/core', 'temp/old-design', 'temp/legacy-code', 'feature', 'app'];

function priorityOf(file) {
  const rel = path.relative(SRC, file);
  let best = -1;
  MODULE_PRIORITY.forEach((m, i) => {
    if (rel.startsWith(m + '/')) best = i;
  });
  return best;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'build' || e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

// widget/* modules: home-screen widgets removed (user decision 2026-10-20)
const all = walk(SRC).filter(
  (f) => f.includes('/src/main/res/') && !f.includes('/ci-actions/') && !path.relative(SRC, f).startsWith('widget/'),
);
// deterministic order (readdir order differs between filesystems and runtimes): a higher-priority module wins
all.sort((a, b) => priorityOf(a) - priorityOf(b) || (a < b ? -1 : a > b ? 1 : 0));

/** The bitmap file names `src/` requires from assets/drawable. */
const srcFiles = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) srcFiles(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
};
const required = new Set();
for (const f of srcFiles(path.join(ROOT, 'src'))) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/require\(['"][^'"]*assets\/drawable\/([^'"]+)['"]\)/g)) {
    required.add(m[1]);
  }
}

// The Fern file name -> the Kotlin drawable it is copied from, where the two differ (the original app's own logo,
// shown next to its name in the import list; the Kotlin file name is outside this repo's naming).
const KOTLIN_NAMES = { 'original_app_logo.png': 'ivywallet_logo.png' };

const bitmapDir = path.join(OUT_ASSETS, 'drawable');
const found = new Map(); // file name -> source (higher priority wins)
for (const f of all.filter((f) => /\/res\/drawable[^/]*\//.test(f))) {
  const name = path.basename(f);
  for (const wanted of required) if ((KOTLIN_NAMES[wanted] ?? wanted) === name) found.set(wanted, f);
}
const missing = [...required].filter((n) => !found.has(n));
if (missing.length > 0) throw new Error(`not in the Kotlin resources: ${missing.join(', ')}`);
fs.rmSync(bitmapDir, { recursive: true, force: true });
fs.mkdirSync(bitmapDir, { recursive: true });
for (const [name, f] of found) fs.copyFileSync(f, path.join(bitmapDir, name));
console.log(`assets/drawable: ${found.size} bitmaps`);
