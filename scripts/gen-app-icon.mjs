#!/usr/bin/env node
/**
 * Draws the app icon, splash and notification icon from the Lucide `leaf` glyph (the same glyph as the in-app
 * `BrandMark`) in the theme's primary colors, to `assets/`. No image tools needed: the glyph's SVG path is read from
 * `lucide-react-native`, flattened to polylines and stroked as a distance field (round caps and joins, like Lucide).
 *
 *   bun scripts/gen-app-icon.mjs
 *
 * Colors: `src/fern/ui/theme/tokens.ts` (light `primary` / `onPrimary`, dark `primary`); keep `app.json` in sync.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const GLYPH = 'leaf';
const PRIMARY = '#1E6B4A';
const ON_PRIMARY = '#FFFFFF';
const PRIMARY_DARK = '#62C595';
const STROKE = 2; // Lucide units (viewBox 24)

// `leaf` glyph in a `size`-px canvas: `box` = px of Lucide's 24-unit viewBox, centered on the glyph's own bounds.
const OUTPUTS = [
  // Legacy launcher icon: a full-bleed tile, glyph at half the tile like `BrandMark`.
  { file: 'icon.png', size: 1024, box: 512, color: ON_PRIMARY, background: PRIMARY },
  // Adaptive icon (108 dp canvas, 72 dp visible): glyph at half the visible area; background = adaptiveIcon.backgroundColor.
  { file: 'android-icon-foreground.png', size: 1024, box: 1024 * (72 / 108) * 0.5, color: ON_PRIMARY },
  { file: 'android-icon-monochrome.png', size: 1024, box: 1024 * (72 / 108) * 0.5, color: ON_PRIMARY },
  // Splash (shown at imageWidth 160 dp, inside Android 12's round icon mask).
  { file: 'splash-icon.png', size: 512, box: 512 * 0.62, color: PRIMARY },
  { file: 'splash-icon-dark.png', size: 512, box: 512 * 0.62, color: PRIMARY_DARK },
  // Status-bar notification icon (24 dp, alpha only): Lucide's grid already has the 2 dp padding.
  { file: 'notification-icon.png', size: 96, box: 96, color: ON_PRIMARY },
];

function glyphPaths(name) {
  const file = path.join(ROOT, 'node_modules/lucide-react-native/dist/esm/icons', `${name}.mjs`);
  const src = fs.readFileSync(file, 'utf8');
  if (/"(circle|rect|line|polyline|polygon|ellipse)"/.test(src))
    throw new Error(`${name}: only <path> nodes supported`);
  const paths = [...src.matchAll(/\bd: "([^"]+)"/g)].map((m) => m[1]);
  if (paths.length === 0) throw new Error(`${name}: no path data in ${file}`);
  return paths;
}

// ---------------------------------------------------------------- SVG path → polylines

function tokenize(d) {
  const tokens = [];
  let i = 0;
  let lastCmd = '';
  let argIndex = 0;
  const number = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i;
  while (i < d.length) {
    const c = d[i];
    if (/[\s,]/.test(c)) {
      i++;
    } else if (/[a-z]/i.test(c)) {
      tokens.push(c);
      lastCmd = c;
      argIndex = 0;
      i++;
    } else if (/[aA]/.test(lastCmd) && (argIndex % 7 === 3 || argIndex % 7 === 4)) {
      // Arc flags are single digits and may be written without separators ("0 0010-10").
      tokens.push(Number(c));
      argIndex++;
      i++;
    } else {
      const m = number.exec(d.slice(i));
      if (!m) throw new Error(`bad path data at ${i}: ${d.slice(i, i + 10)}`);
      tokens.push(Number(m[0]));
      argIndex++;
      i += m[0].length;
    }
  }
  return tokens;
}

function arcPoints(x0, y0, rx, ry, phiDeg, largeArc, sweep, x, y) {
  // SVG spec F.6.5: endpoint → center parameterization.
  if (rx === 0 || ry === 0) return [[x, y]];
  const phi = (phiDeg * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x0 - x) / 2;
  const dy = (y0 - y) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    rx *= Math.sqrt(lambda);
    ry *= Math.sqrt(lambda);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const coef = (largeArc === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (coef * rx * y1) / ry;
  const cy1 = (-coef * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (x0 + x) / 2;
  const cy = sin * cx1 + cos * cy1 + (y0 + y) / 2;
  const angle = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const theta = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const steps = Math.max(8, Math.ceil(Math.abs(delta) * 24));
  const out = [];
  for (let s = 1; s <= steps; s++) {
    const t = theta + (delta * s) / steps;
    const ex = rx * Math.cos(t);
    const ey = ry * Math.sin(t);
    out.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
  return out;
}

function cubicPoints(x0, y0, x1, y1, x2, y2, x, y) {
  const out = [];
  const steps = 32;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const u = 1 - t;
    out.push([
      u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x,
      u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y,
    ]);
  }
  return out;
}

/** Polylines (one per subpath) of an SVG path; supports M L H V C A Z (both cases). */
function flatten(d) {
  const tokens = tokenize(d);
  const lines = [];
  let line = null;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  let cmd = '';
  let i = 0;
  const num = () => {
    const v = tokens[i++];
    if (typeof v !== 'number') throw new Error(`expected a number in ${d}`);
    return v;
  };
  while (i < tokens.length) {
    if (typeof tokens[i] === 'string') cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const ox = rel ? x : 0;
    const oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case 'M':
        x = ox + num();
        y = oy + num();
        sx = x;
        sy = y;
        line = [[x, y]];
        lines.push(line);
        cmd = rel ? 'l' : 'L'; // further pairs are line-tos
        break;
      case 'L':
        x = ox + num();
        y = oy + num();
        line.push([x, y]);
        break;
      case 'H':
        x = ox + num();
        line.push([x, y]);
        break;
      case 'V':
        y = oy + num();
        line.push([x, y]);
        break;
      case 'C': {
        const [x1, y1, x2, y2] = [ox + num(), oy + num(), ox + num(), oy + num()];
        const [ex, ey] = [ox + num(), oy + num()];
        line.push(...cubicPoints(x, y, x1, y1, x2, y2, ex, ey));
        x = ex;
        y = ey;
        break;
      }
      case 'A': {
        const [rx, ry, phi, large, sweep] = [num(), num(), num(), num(), num()];
        const [ex, ey] = [ox + num(), oy + num()];
        line.push(...arcPoints(x, y, rx, ry, phi, large, sweep, ex, ey));
        x = ex;
        y = ey;
        break;
      }
      case 'Z':
        line.push([sx, sy]);
        x = sx;
        y = sy;
        break;
      default:
        throw new Error(`unsupported path command ${cmd} in ${d}`);
    }
  }
  return lines;
}

// ---------------------------------------------------------------- rendering

function hex(color) {
  const n = parseInt(color.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function render({ size, box, color, background }, segments, bounds) {
  const scale = box / 24;
  const offX = size / 2 - ((bounds.minX + bounds.maxX) / 2) * scale;
  const offY = size / 2 - ((bounds.minY + bounds.maxY) / 2) * scale;
  const half = (STROKE / 2) * scale;
  const fg = hex(color);
  const bg = background ? hex(background) : null;
  // Each pixel only measures the segments whose stroke can reach its grid cell.
  const CELL = 16;
  const cells = Math.ceil(size / CELL);
  const grid = Array.from({ length: cells * cells }, () => []);
  const reach = half + 1;
  for (const seg of segments) {
    const [ax, ay, bx, by] = seg.map((v, k) => v * scale + (k % 2 === 0 ? offX : offY));
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach) / CELL));
    const c1 = Math.min(cells - 1, Math.floor((Math.max(ax, bx) + reach) / CELL));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by) - reach) / CELL));
    const r1 = Math.min(cells - 1, Math.floor((Math.max(ay, by) + reach) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) grid[r * cells + c].push(seg);
  }
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const gx = (px + 0.5 - offX) / scale;
      const gy = (py + 0.5 - offY) / scale;
      let best = Infinity;
      for (const [ax, ay, bx, by] of grid[Math.floor(py / CELL) * cells + Math.floor(px / CELL)]) {
        const vx = bx - ax;
        const vy = by - ay;
        const len = vx * vx + vy * vy;
        const t = len === 0 ? 0 : Math.min(1, Math.max(0, ((gx - ax) * vx + (gy - ay) * vy) / len));
        const dx = gx - ax - t * vx;
        const dy = gy - ay - t * vy;
        best = Math.min(best, dx * dx + dy * dy);
      }
      const coverage = Math.min(1, Math.max(0, half + 0.5 - Math.sqrt(best) * scale));
      const o = (py * size + px) * 4;
      if (bg) {
        for (let c = 0; c < 3; c++) rgba[o + c] = Math.round(bg[c] + (fg[c] - bg[c]) * coverage);
        rgba[o + 3] = 255;
      } else {
        rgba[o] = fg[0];
        rgba[o + 1] = fg[1];
        rgba[o + 2] = fg[2];
        rgba[o + 3] = Math.round(255 * coverage);
      }
    }
  }
  return rgba;
}

// ---------------------------------------------------------------- PNG

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- main

const lines = glyphPaths(GLYPH).flatMap(flatten);
const segments = lines.flatMap((l) => l.slice(1).map((p, k) => [l[k][0], l[k][1], p[0], p[1]]));
const points = lines.flat();
const bounds = {
  minX: Math.min(...points.map((p) => p[0])) - STROKE / 2,
  maxX: Math.max(...points.map((p) => p[0])) + STROKE / 2,
  minY: Math.min(...points.map((p) => p[1])) - STROKE / 2,
  maxY: Math.max(...points.map((p) => p[1])) + STROKE / 2,
};
for (const out of OUTPUTS) {
  fs.writeFileSync(path.join(ROOT, 'assets', out.file), png(out.size, render(out, segments, bounds)));
  console.log(`assets/${out.file} (${out.size}×${out.size})`);
}
