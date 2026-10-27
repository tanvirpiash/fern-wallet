/**
 * No Compose control inside a React Native press (v1.7.0: Pay / Skip opened the transaction, the rate override's ×
 * opened the editor). Gesture-handler's button (`Tappable`, a tappable `Card` / `ListRow`) takes the touch from every
 * child that isn't a gesture-handler button, so a Compose Button, IconButton, Chip, … inside it never gets its tap.
 * `useOutsideTappable` fails at render; this scan covers the screens no test renders. A nested `Tappable` is fine
 * (gesture-handler gives the inner button the touch); a `Card`'s `actions` are outside its press.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '../src');

const COMPOSE_CONTROL =
  /<(Button|IconButton|Fab|Segmented|TextField|SearchField)\b|<Chip\b[^>]*?\b(onPress|onRemove|onEdit)=/s;

function sources(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) sources(p, out);
    else if (p.endsWith('.tsx') && !p.includes('.test.')) out.push(p);
  }
  return out;
}

/** The end of the JSX opening tag starting at `start` (the index of its `>`), skipping `{…}` expressions. */
function openingTagEnd(src: string, start: number): number {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return i;
  }
  return src.length;
}

/** The children of the element whose opening tag ends at `openEnd` (same-name nesting counted). */
function childrenOf(src: string, tag: string, openEnd: number): string {
  const tags = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
  tags.lastIndex = openEnd + 1;
  let level = 1;
  for (let m = tags.exec(src); m != null; m = tags.exec(src)) {
    if (m[0].startsWith('</')) {
      if (--level === 0) return src.slice(openEnd + 1, m.index);
    } else if (src[openingTagEnd(src, m.index) - 1] !== '/') level++;
  }
  return '';
}

/** An opening tag without the contents of its `{…}` expressions: its own props only. */
function ownProps(open: string): string {
  let depth = 0;
  let out = '';
  for (const c of open) {
    if (c === '}') depth--;
    if (depth === 0) out += c;
    if (c === '{') depth++;
  }
  return out;
}

/** The `name={…}` props of an opening tag (the JSX passed in them). */
function jsxProps(open: string, names: readonly string[]): string {
  return names
    .map((name) => {
      const at = open.indexOf(`${name}={`);
      if (at < 0) return '';
      let depth = 0;
      for (let i = at + name.length + 1; i < open.length; i++) {
        if (open[i] === '{') depth++;
        else if (open[i] === '}' && --depth === 0) return open.slice(at, i + 1);
      }
      return '';
    })
    .join('\n');
}

describe('Compose controls are never inside a React Native press', () => {
  it('no Tappable / tappable Card / tappable ListRow contains one', () => {
    const found: string[] = [];
    for (const file of sources(SRC)) {
      const src = fs.readFileSync(file, 'utf8');
      for (const m of src.matchAll(/<(Tappable|Card|ListRow)\b/g)) {
        const tag = m[1]!;
        const end = openingTagEnd(src, m.index);
        const open = src.slice(m.index, end + 1);
        if (!/\b(onPress|onLongPress)=/.test(ownProps(open))) continue;
        const inside =
          (open.endsWith('/>') ? '' : childrenOf(src, tag, end)) +
          (tag === 'ListRow' ? jsxProps(open, ['leading', 'trailing']) : '');
        const hit = COMPOSE_CONTROL.exec(inside);
        if (hit != null) {
          const line = src.slice(0, m.index).split('\n').length;
          found.push(`${path.relative(SRC, file)}:${line} <${tag}> contains <${hit[1] ?? 'Chip'}>`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});
