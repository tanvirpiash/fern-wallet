/**
 * Every text token on every background it is drawn on reaches WCAG AA (4.5:1) in light, dark and AMOLED. textSubtle
 * is held to 4.5 too: it is used for readable captions and values, not only for hints.
 */
import { describe, expect, it } from 'vitest';
import { palettes, type FernColors, type FernMode } from './tokens';

type ColorToken = { [K in keyof FernColors]: FernColors[K] extends string ? K : never }[keyof FernColors];

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const SURFACES: readonly ColorToken[] = ['bg', 'surface', 'surfaceAlt', 'surfaceRaised'];
const SOFT_TINTS: readonly ColorToken[] = [
  'primarySoft',
  'accentSoft',
  'incomeSoft',
  'expenseSoft',
  'transferSoft',
  'dangerSoft',
];
const TEXT_ON_SURFACES: readonly ColorToken[] = [
  'text',
  'textMuted',
  'textSubtle',
  'primary',
  'accent',
  'income',
  'expense',
  'transfer',
  'danger',
];

/** [text, background] pairs the UI draws. */
const PAIRS: readonly (readonly [ColorToken, ColorToken])[] = [
  ...TEXT_ON_SURFACES.flatMap((fg) => SURFACES.map((bg) => [fg, bg] as const)),
  // tinted cards / tiles (amount tile, soft cards) carry ordinary text
  ...(['text', 'textMuted'] as const).flatMap((fg) => SOFT_TINTS.map((bg) => [fg, bg] as const)),
  // badges: the type color on its own tint
  ['income', 'incomeSoft'],
  ['expense', 'expenseSoft'],
  ['transfer', 'transferSoft'],
  ['danger', 'dangerSoft'],
  // filled and tonal controls
  ['onPrimary', 'primary'],
  ['onPrimarySoft', 'primarySoft'],
  ['onAccentSoft', 'accentSoft'],
  ['onDanger', 'danger'],
  // the bottom navigation bar's icons
  ['navInk', 'navBar'],
  ['navInkActive', 'navBar'],
];

describe('text contrast (WCAG AA 4.5:1)', () => {
  for (const mode of Object.keys(palettes) as FernMode[]) {
    it(`${mode}: every text token on its backgrounds`, () => {
      const colors = palettes[mode];
      const failures = PAIRS.map(([fg, bg]) => ({ fg, bg, ratio: contrast(colors[fg], colors[bg]) }))
        .filter((p) => p.ratio < 4.5)
        .map((p) => `${p.fg} ${colors[p.fg]} on ${p.bg} ${colors[p.bg]}: ${p.ratio.toFixed(2)}`);
      expect(failures).toEqual([]);
    });
  }

  it('the formula (white on black 21:1, same color 1:1)', () => {
    expect(contrast('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#777777')).toBe(1);
  });
});
