// Lists src files with no importers (prod graph from index.ts + src/app/**; separately: test-only).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.argv[2];
const walk = (d, o = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, o);
    else if (/\.(ts|tsx|mts)$/.test(e.name)) o.push(p);
  }
  return o;
};
const files = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'test')), path.join(ROOT, 'index.ts')];
const exts = ['.ts', '.tsx', '/index.ts', '/index.tsx', ''];
const resolve = (from, spec) => {
  let base;
  if (spec.startsWith('@fern/')) base = path.join(ROOT, 'src', spec.slice(5));
  else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec);
  else return null;
  for (const e of exts) {
    const p = base + e;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
};
const deps = new Map();
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  const out = new Set();
  for (const m of s.matchAll(
    /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)|vi\.mock\(\s*['"]([^'"]+)['"]/g,
  )) {
    const r = resolve(f, m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
    if (r) out.add(r);
  }
  deps.set(f, out);
}
const reach = (roots) => {
  const seen = new Set();
  const st = [...roots];
  while (st.length) {
    const f = st.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const d of deps.get(f) ?? []) st.push(d);
  }
  return seen;
};
const isTest = (f) => f.includes('/test/') || /\.test\.tsx?$/.test(f);
const prodRoots = files.filter((f) => (f.endsWith('/index.ts') && path.dirname(f) === ROOT) || f.includes('/src/app/'));
const prod = reach(prodRoots);
const all = reach([...prodRoots, ...files.filter(isTest)]);
const rel = (f) => path.relative(ROOT, f);
const src = files.filter((f) => f.includes('/src/') && !isTest(f));
const dead = src
  .filter((f) => !all.has(f))
  .map(rel)
  .sort();
const testOnly = src
  .filter((f) => all.has(f) && !prod.has(f))
  .map(rel)
  .sort();
const lines = (fs_) => fs_.reduce((n, f) => n + fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').length, 0);
console.log(`DEAD (${dead.length} files, ${lines(dead)} lines):\n` + dead.join('\n'));
console.log(`\nTEST-ONLY (${testOnly.length} files, ${lines(testOnly)} lines):\n` + testOnly.join('\n'));
