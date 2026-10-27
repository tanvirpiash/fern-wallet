import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GLYPHS } from './glyphs.generated';
import { Icons } from './icons';

const GLYPH_DIR = path.resolve(import.meta.dirname, '../../../assets/glyphs');

describe('Compose glyphs (bun scripts/gen-glyphs.mjs)', () => {
  it('every icon of Icons has a vector drawable', () => {
    const missing = Object.entries(Icons)
      .filter(([, icon]) => !GLYPHS.has(icon))
      .map(([name]) => name);
    expect(missing).toEqual([]);
  });

  it('each drawable is one filled path Expo UI can parse (no strokes: its parser reads fills only)', () => {
    const files = fs.readdirSync(GLYPH_DIR).filter((f) => f.endsWith('.xml'));
    expect(files).toHaveLength(new Set(GLYPHS.values()).size);
    for (const file of files) {
      const xml = fs.readFileSync(path.join(GLYPH_DIR, file), 'utf8');
      expect(xml.match(/<path\b/g), file).toHaveLength(1);
      expect(xml, file).toMatch(/android:fillColor="#FF000000"/);
      expect(xml, file).toMatch(/android:fillType="evenOdd"/);
      expect(xml, file).not.toMatch(/stroke/i);
    }
  });
});
