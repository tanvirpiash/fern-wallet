/**
 * The fonts are embedded at build time (`expo-font` plugin in app.json; on Android a font file's name is its family):
 * every family the type scale uses has its file there, and nothing else is embedded. They are the package's Manrope
 * with one fix (`scripts/gen-fonts.mjs`): the lower dot of ÷ sat on the bar in every weight.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fontFamily } from '@fern/fern/ui/theme/tokens';

const ROOT = path.resolve(import.meta.dirname, '..');

function embeddedFonts(): string[] {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')) as {
    expo: { plugins: (string | [string, { fonts?: string[] }])[] };
  };
  const plugin = config.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-font');
  return Array.isArray(plugin) ? (plugin[1].fonts ?? []) : [];
}

// ---------------------------------------------------------------- a minimal TrueType reader (independent of the script)

interface Table {
  readonly entry: number;
  readonly offset: number;
  readonly length: number;
}

function tables(font: Buffer): Record<string, Table> {
  const out: Record<string, Table> = {};
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const entry = 12 + 16 * i;
    out[font.toString('latin1', entry, entry + 4)] = {
      entry,
      offset: font.readUInt32BE(entry + 8),
      length: font.readUInt32BE(entry + 12),
    };
  }
  return out;
}

function table(t: Record<string, Table>, tag: string): Table {
  const found = t[tag];
  if (found == null) throw new Error(`no ${tag} table`);
  return found;
}

/** The glyph id of a BMP code point (`cmap` format 4). */
function glyphId(font: Buffer, t: Record<string, Table>, codePoint: number): number {
  const cmap = table(t, 'cmap').offset;
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 8 + 8 * i);
    if (font.readUInt16BE(sub) !== 4) continue;
    const n = font.readUInt16BE(sub + 6) / 2;
    const [ends, starts] = [sub + 14, sub + 16 + 2 * n];
    const [deltas, ranges] = [starts + 2 * n, starts + 4 * n];
    for (let s = 0; s < n; s++) {
      const start = font.readUInt16BE(starts + 2 * s);
      if (codePoint < start || codePoint > font.readUInt16BE(ends + 2 * s)) continue;
      const delta = font.readInt16BE(deltas + 2 * s);
      const range = font.readUInt16BE(ranges + 2 * s);
      if (range === 0) return (codePoint + delta) & 0xffff;
      return (font.readUInt16BE(ranges + 2 * s + range + 2 * (codePoint - start)) + delta) & 0xffff;
    }
  }
  throw new Error(`no glyph for U+${codePoint.toString(16)}`);
}

function glyphAt(font: Buffer, t: Record<string, Table>, id: number): number {
  const loca = table(t, 'loca').offset;
  const long = font.readInt16BE(table(t, 'head').offset + 50) === 1;
  return table(t, 'glyf').offset + (long ? font.readUInt32BE(loca + 4 * id) : 2 * font.readUInt16BE(loca + 2 * id));
}

interface Part {
  readonly id: number;
  readonly yMin: number;
  readonly yMax: number;
}

/** The parts of ÷ as placed (each component's box moved by its offset); and where the glyph record is. */
function divisionSign(font: Buffer): { readonly parts: Part[]; readonly at: number; readonly end: number } {
  const t = tables(font);
  const at = glyphAt(font, t, glyphId(font, t, 0xf7));
  expect(font.readInt16BE(at)).toBeLessThan(0); // composite
  const parts: Part[] = [];
  let p = at + 10;
  for (;;) {
    const flags = font.readUInt16BE(p);
    const id = font.readUInt16BE(p + 2);
    const words = (flags & 1) !== 0;
    const dy = words ? font.readInt16BE(p + 6) : font.readInt8(p + 5);
    const g = glyphAt(font, t, id);
    parts.push({ id, yMin: font.readInt16BE(g + 4) + dy, yMax: font.readInt16BE(g + 8) + dy });
    p += 4 + (words ? 4 : 2) + (flags & 0x8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
    if (!(flags & 0x20)) return { parts, at, end: p };
  }
}

function checksum(font: Buffer, offset: number, length: number): number {
  let sum = 0;
  for (let i = 0; i < length; i += 4) {
    const padded = Buffer.alloc(4);
    font.copy(padded, 0, offset + i, Math.min(offset + i + 4, offset + length));
    sum = (sum + padded.readUInt32BE(0)) >>> 0;
  }
  return sum;
}

const fontFiles = (): string[] => embeddedFonts().map((file) => path.join(ROOT, file));
const original = (file: string): Buffer => {
  const name = path.basename(file, '.ttf');
  return fs.readFileSync(
    path.join(ROOT, 'node_modules/@expo-google-fonts/manrope', name.replace('Manrope_', ''), `${name}.ttf`),
  );
};

describe('fonts', () => {
  it('embeds exactly the families the type scale uses, and the files exist', () => {
    const files = embeddedFonts();
    for (const file of files) expect(fs.existsSync(path.join(ROOT, file)), file).toBe(true);
    expect(files.map((file) => path.basename(file, '.ttf')).sort()).toEqual(Object.values(fontFamily).sort());
  });

  it('÷ has its dots the same distance above and below the bar, in every embedded weight', () => {
    for (const file of fontFiles()) {
      const { parts } = divisionSign(fs.readFileSync(file));
      const dots = parts.filter((it) => parts.filter((other) => other.id === it.id).length === 2);
      const bar = parts.find((it) => !dots.includes(it))!;
      const [lower, upper] = [...dots].sort((a, b) => a.yMin - b.yMin);
      const above = upper!.yMin - bar.yMax;
      const below = bar.yMin - lower!.yMax;
      expect(below, path.basename(file)).toBeGreaterThan(0); // the package's lower dot overlapped the bar
      expect(below, path.basename(file)).toBe(above);
    }
  });

  it("is the package's font with only ÷ changed, with valid checksums (re-run scripts/gen-fonts.mjs after an update)", () => {
    for (const file of fontFiles()) {
      const font = fs.readFileSync(file);
      const before = original(file);
      expect(font.length).toBe(before.length);
      const t = tables(before);
      const { at, end } = divisionSign(before);
      const allowed = (i: number) =>
        (i >= at && i < end) || // the ÷ glyph record: its box and the lower dot's offset
        (i >= table(t, 'glyf').entry + 4 && i < table(t, 'glyf').entry + 8) || // the glyf table's checksum
        (i >= table(t, 'head').offset + 8 && i < table(t, 'head').offset + 12); // head.checkSumAdjustment
      const changed = [...font.keys()].filter((i) => font[i] !== before[i]);
      expect(changed.length, path.basename(file)).toBeGreaterThan(0);
      expect(
        changed.filter((i) => !allowed(i)),
        path.basename(file),
      ).toEqual([]);

      const glyf = table(tables(font), 'glyf');
      expect(checksum(font, glyf.offset, glyf.length)).toBe(font.readUInt32BE(glyf.entry + 4));
      expect(checksum(font, 0, font.length)).toBe(0xb1b0afba);
    }
  });
});
