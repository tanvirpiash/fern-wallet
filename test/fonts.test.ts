/**
 * The fonts are embedded at build time (`expo-font` plugin in app.json; on Android a font file's name is its family):
 * every family the type scale uses has its file there, and nothing else is embedded.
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

describe('fonts', () => {
  it('embeds exactly the families the type scale uses, and the files exist', () => {
    const files = embeddedFonts();
    for (const file of files) expect(fs.existsSync(path.join(ROOT, file)), file).toBe(true);
    expect(files.map((file) => path.basename(file, '.ttf')).sort()).toEqual(Object.values(fontFamily).sort());
  });
});
