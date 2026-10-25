#!/usr/bin/env node
// Prints the e2e report as Markdown for $GITHUB_STEP_SUMMARY. Usage: bun scripts/e2e/summary.mjs <outDir>
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] ?? 'e2e-out';
const reportPath = join(out, 'report.json');
if (!existsSync(reportPath)) {
  console.log('## Emulator smoke walk\n\nNo report.json (the walk did not run).');
  process.exit(0);
}
const r = JSON.parse(readFileSync(reportPath, 'utf8'));
const lines = [
  '## Emulator smoke walk',
  '',
  `**${r.passed} passed, ${r.failed} failed** · results on branch \`e2e-results\``,
  '',
];
lines.push('| Step | Result | Time | Note |', '|---|---|---|---|');
for (const s of r.steps) {
  const note = [s.error, s.skipped, s.running ? '' : 'app not running']
    .filter(Boolean)
    .join('; ')
    .replaceAll('|', '\\|');
  const result = !s.ok ? '❌' : s.skipped ? '⏭️' : '✅';
  lines.push(`| ${s.name} | ${result} | ${(s.ms / 1000).toFixed(1)} s | ${note} |`);
}
if (r.fatal) lines.push('', '```', r.fatal, '```');
const errPath = join(out, 'logcat-errors.txt');
if (existsSync(errPath)) {
  const errs = readFileSync(errPath, 'utf8')
    .split('\n')
    .filter((l) => /FATAL|ReactNativeJS|Error|Exception/.test(l))
    .slice(0, 60);
  if (errs.length)
    lines.push('', '<details><summary>Logcat errors (first 60)</summary>', '', '```', ...errs, '```', '</details>');
}
console.log(lines.join('\n'));
