#!/usr/bin/env node
/**
 * Copies the Manrope weights the app embeds (`app.json`, `expo-font` plugin) from `@expo-google-fonts/manrope` to
 * `assets/fonts/`, with one fix: the division sign. Manrope's ÷ is a composite glyph (the minus bar and two copies of
 * the period-like dot), and in every weight its lower dot is placed over the bar (Bold: bar 626–815, upper dot 902–1149,
 * lower dot 418–665 font units) — the sign looks lopsided. The lower dot is moved to the same gap below the bar as the
 * upper dot has above it; nothing else changes (the glyph's bounding box and the checksums follow). Run it after
 * updating the package; `test/fonts.test.ts` fails while the files differ from the package by more than this.
 *
 *   bun scripts/gen-fonts.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const WEIGHTS = ['500Medium', '600SemiBold', '700Bold', '800ExtraBold'];
const DIVISION_SIGN = 0xf7;

// composite glyph component flags (OpenType `glyf`)
const ARG_1_AND_2_ARE_WORDS = 0x1;
const ARGS_ARE_XY_VALUES = 0x2;
const WE_HAVE_A_SCALE = 0x8;
const MORE_COMPONENTS = 0x20;
const WE_HAVE_AN_X_AND_Y_SCALE = 0x40;
const WE_HAVE_A_TWO_BY_TWO = 0x80;

function tables(font) {
  const count = font.readUInt16BE(4);
  const out = {};
  for (let i = 0; i < count; i++) {
    const entry = 12 + 16 * i;
    out[font.toString('latin1', entry, entry + 4)] = {
      entry,
      offset: font.readUInt32BE(entry + 8),
      length: font.readUInt32BE(entry + 12),
    };
  }
  return out;
}

/** The glyph id of a BMP code point (`cmap` format 4). */
function glyphId(font, t, codePoint) {
  const cmap = t.cmap.offset;
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 8 + 8 * i);
    if (font.readUInt16BE(sub) !== 4) continue;
    const segments = font.readUInt16BE(sub + 6) / 2;
    const ends = sub + 14;
    const starts = ends + 2 * segments + 2;
    const deltas = starts + 2 * segments;
    const rangeOffsets = deltas + 2 * segments;
    for (let s = 0; s < segments; s++) {
      if (codePoint > font.readUInt16BE(ends + 2 * s) || codePoint < font.readUInt16BE(starts + 2 * s)) continue;
      const delta = font.readInt16BE(deltas + 2 * s);
      const rangeOffset = font.readUInt16BE(rangeOffsets + 2 * s);
      if (rangeOffset === 0) return (codePoint + delta) & 0xffff;
      const at = rangeOffsets + 2 * s + rangeOffset + 2 * (codePoint - font.readUInt16BE(starts + 2 * s));
      const id = font.readUInt16BE(at);
      return id === 0 ? 0 : (id + delta) & 0xffff;
    }
  }
  throw new Error(`no glyph for U+${codePoint.toString(16)}`);
}

function glyphOffset(font, t, id) {
  const longOffsets = font.readInt16BE(t.head.offset + 50) === 1;
  const loca = t.loca.offset;
  return t.glyf.offset + (longOffsets ? font.readUInt32BE(loca + 4 * id) : 2 * font.readUInt16BE(loca + 2 * id));
}

/** A glyph's bounding box. */
function box(font, at) {
  return { yMin: font.readInt16BE(at + 4), yMax: font.readInt16BE(at + 8) };
}

/** The components of a composite glyph: glyph id, where its y offset is stored and the offset. */
function components(font, at) {
  if (font.readInt16BE(at) >= 0) throw new Error('÷ is not a composite glyph any more: check the fix');
  const out = [];
  let p = at + 10;
  for (;;) {
    const flags = font.readUInt16BE(p);
    const id = font.readUInt16BE(p + 2);
    if (!(flags & ARGS_ARE_XY_VALUES)) throw new Error('÷ component placed by points: check the fix');
    const words = (flags & ARG_1_AND_2_ARE_WORDS) !== 0;
    const yAt = words ? p + 6 : p + 5;
    out.push({ id, yAt, words, dy: words ? font.readInt16BE(yAt) : font.readInt8(yAt) });
    p += 4 + (words ? 4 : 2);
    if (flags & WE_HAVE_A_SCALE) p += 2;
    else if (flags & WE_HAVE_AN_X_AND_Y_SCALE) p += 4;
    else if (flags & WE_HAVE_A_TWO_BY_TWO) p += 8;
    if (!(flags & MORE_COMPONENTS)) return out;
  }
}

/** The OpenType checksum: the sum of the big-endian 32-bit words (zero-padded). */
function checksum(font, offset, length) {
  let sum = 0;
  for (let i = 0; i < length; i += 4) {
    let word = 0;
    for (let b = 0; b < 4; b++) word = (word << 8) | (i + b < length ? font[offset + i + b] : 0);
    sum = (sum + (word >>> 0)) >>> 0;
  }
  return sum;
}

/** `font` with the lower dot of ÷ moved below the bar (the upper dot's gap). */
export function fixDivisionSign(original) {
  const font = Buffer.from(original);
  const t = tables(font);
  const at = glyphOffset(font, t, glyphId(font, t, DIVISION_SIGN));
  const parts = components(font, at);
  const dots = parts.filter((it) => parts.filter((other) => other.id === it.id).length === 2);
  const bar = parts.find((it) => !dots.includes(it));
  if (parts.length !== 3 || dots.length !== 2 || bar == null) throw new Error('÷ is not bar + two dots: check the fix');
  const [upper, lower] = dots[0].dy > dots[1].dy ? dots : [dots[1], dots[0]];
  const barBox = box(font, glyphOffset(font, t, bar.id));
  const dotBox = box(font, glyphOffset(font, t, upper.id));
  const top = { yMin: barBox.yMin + bar.dy, yMax: barBox.yMax + bar.dy };
  const gap = upper.dy + dotBox.yMin - top.yMax;
  const dy = top.yMin - gap - dotBox.yMax;
  if (lower.words) font.writeInt16BE(dy, lower.yAt);
  else font.writeInt8(dy, lower.yAt);
  // the glyph's box: from the moved dot's bottom to the upper dot's top
  font.writeInt16BE(Math.min(top.yMin, dy + dotBox.yMin, upper.dy + dotBox.yMin), at + 4);
  font.writeInt16BE(Math.max(top.yMax, dy + dotBox.yMax, upper.dy + dotBox.yMax), at + 8);
  // checksums: the `glyf` table, then the whole font (`head.checkSumAdjustment`)
  font.writeUInt32BE(checksum(font, t.glyf.offset, t.glyf.length), t.glyf.entry + 4);
  font.writeUInt32BE(0, t.head.offset + 8);
  font.writeUInt32BE((0xb1b0afba - checksum(font, 0, font.length)) >>> 0, t.head.offset + 8);
  return font;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  fs.mkdirSync(path.join(ROOT, 'assets/fonts'), { recursive: true });
  for (const weight of WEIGHTS) {
    const file = `Manrope_${weight}.ttf`;
    const original = fs.readFileSync(path.join(ROOT, 'node_modules/@expo-google-fonts/manrope', weight, file));
    fs.writeFileSync(path.join(ROOT, 'assets/fonts', file), fixDivisionSign(original));
    console.log(`assets/fonts/${file}: ÷ fixed`);
  }
}
