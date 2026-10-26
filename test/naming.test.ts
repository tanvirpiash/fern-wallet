/**
 * The app is Fern Wallet: no "ivy" in tracked file names or contents (user decision 2026-10-25, work item
 * docs/history/work-items/fern-naming.md), except the allowlist below. An entry names the text it allows: a line is
 * fine when it has no "ivy" left once that text is removed, so a new mention on an allowed line still fails.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const NAME = /ivy/i;

interface Allowed {
  readonly file: RegExp;
  /** the allowed text on a line (global) */
  readonly text: RegExp;
  readonly why: string;
}

const ALLOWLIST: readonly Allowed[] = [
  { file: /^docs\/history\//, text: /.*/g, why: 'the porting log, archived unchanged (user decision 2026-10-26)' },
  { file: /^test\/naming\.test\.ts$/, text: /.*/g, why: 'this guard and its allowlist' },
  { file: /^bun\.lock$/, text: /"sha512-[^"]*"/g, why: 'package integrity hashes that happen to contain the letters' },
  {
    file: /^src\/features\/import\/logic\/importType\.ts$/,
    text: /'com\.ivy\.wallet'|'Ivy Wallet'/g,
    why: 'the Import screen names the other app files come from: its Play id and label (user decision 2026-10-26)',
  },
  {
    file: /^scripts\/gen-resources\.mjs$/,
    text: /'ivywallet_logo\.png'/g,
    why: "the Kotlin checkout's file name of that app's logo (copied as original_app_logo.png)",
  },
  {
    file: /^src\/core\/db\/databaseFileMove\.ts$/,
    text: /'ivywallet\.db'/g,
    why: 'the database file name up to v1.4.1, moved once on start',
  },
  {
    file: /^src\/core\/storage\/storageKeyMove(\.test)?\.ts$/,
    text: /'prefs:ivy_wallet_prefs:'|'datastore:ivy_wallet_datastore_v1'/g,
    why: 'the settings item names up to v1.4.1, moved once on start',
  },
  {
    file: /^src\/features\/drive-backup\/logic\/driveBackup\.edge\.test\.ts$/,
    text: /`IvyWalletBackup_\$\{i\}\.zip`/g,
    why: 'Drive backups uploaded up to v1.4.1 keep their old name and must still count and restore',
  },
  {
    file: /^AGENTS\.md$/,
    text: /`\/home\/tanvir\/ivy-wallet`/g,
    why: 'where the Kotlin reference checkout lives (outside this repo, read-only)',
  },
];

function trackedFiles(): string[] {
  return execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean);
}

const allowed = (file: string, line: string): boolean =>
  ALLOWLIST.some((a) => a.file.test(file) && !NAME.test(line.replace(a.text, '')));

describe('Fern naming', () => {
  const files = trackedFiles();

  it('no tracked file or folder name contains "ivy"', () => {
    expect(files.filter((f) => NAME.test(f) && !allowed(f, f))).toEqual([]);
  });

  it('no tracked file contains "ivy" outside the allowlist', () => {
    const found: string[] = [];
    for (const file of files) {
      const full = path.join(ROOT, file);
      if (!fs.existsSync(full)) continue; // deleted in the working tree
      const bytes = fs.readFileSync(full);
      if (bytes.includes(0)) continue; // binary
      bytes
        .toString('utf8')
        .split('\n')
        .forEach((line, i) => {
          if (NAME.test(line) && !allowed(file, line)) found.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
        });
    }
    expect(found).toEqual([]);
  });

  it('every allowlist entry is still needed', () => {
    const unused = ALLOWLIST.filter((a) => !files.some((f) => a.file.test(f))).map((a) => a.file.source);
    expect(unused).toEqual([]);
  });
});
