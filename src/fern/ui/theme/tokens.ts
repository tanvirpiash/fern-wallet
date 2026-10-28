/**
 * Fern design tokens — the single source for color, type, spacing, radii, elevation and motion.
 * See docs/DESIGN.md for the rationale. Never hard-code a color or size in a screen: read it from
 * `useFern()` (colors depend on the theme mode).
 */
import type { TextStyle, ViewStyle } from 'react-native';

export type FernMode = 'light' | 'dark' | 'amoled';

export interface FernColors {
  /** app background (warm paper / deep forest) */
  readonly bg: string;
  /** cards, rows, bars */
  readonly surface: string;
  /** sunken fills: inputs, segmented tracks, skeletons, pressed rows */
  readonly surfaceAlt: string;
  /** sheets and dialogs */
  readonly surfaceRaised: string;
  readonly border: string;
  readonly borderStrong: string;

  readonly text: string;
  readonly textMuted: string;
  readonly textSubtle: string;

  /** brand: fern green */
  readonly primary: string;
  readonly primaryPressed: string;
  readonly onPrimary: string;
  readonly primarySoft: string;
  readonly onPrimarySoft: string;

  /** ochre highlight: upcoming/planned, warnings, "attention" */
  readonly accent: string;
  readonly accentSoft: string;
  readonly onAccentSoft: string;

  readonly income: string;
  readonly incomeSoft: string;
  readonly expense: string;
  readonly expenseSoft: string;
  readonly transfer: string;
  readonly transferSoft: string;

  readonly danger: string;
  readonly dangerSoft: string;
  readonly onDanger: string;

  readonly scrim: string;
  readonly ripple: string;
  /** ripple on filled `primary` / `danger` surfaces (buttons, FAB) */
  readonly rippleOnPrimary: string;
  /** the thumb of a `Switch` */
  readonly knob: string;
  /** the bottom navigation bar: a dark bar in every mode (`BottomNav`) */
  readonly navBar: string;
  /** a tab's icon on the bar */
  readonly navInk: string;
  /** the selected tab's icon and dot on the bar */
  readonly navInkActive: string;
  /** a tab's pressed ripple on the bar */
  readonly navRipple: string;
  /** categorical chart palette (8 hues, tuned per mode) */
  readonly chart: readonly string[];
}

const light: FernColors = {
  bg: '#F5F3EE',
  surface: '#FFFFFF',
  surfaceAlt: '#ECE9E2',
  surfaceRaised: '#FFFFFF',
  border: '#E4E0D7',
  borderStrong: '#CEC9BE',

  text: '#15191A',
  textMuted: '#585F5B',
  textSubtle: '#656965',

  primary: '#1E6B4A',
  primaryPressed: '#16573B',
  onPrimary: '#FFFFFF',
  primarySoft: '#DCEBE2',
  onPrimarySoft: '#0F4A31',

  accent: '#8E5E18',
  accentSoft: '#F5E8CE',
  onAccentSoft: '#6B4410',

  income: '#1A764D',
  incomeSoft: '#DDF1E6',
  expense: '#B53D34',
  expenseSoft: '#FAE3E0',
  transfer: '#3B5BDB',
  transferSoft: '#E3E8FB',

  danger: '#B53D34',
  dangerSoft: '#FAE3E0',
  onDanger: '#FFFFFF',

  scrim: 'rgba(12, 16, 14, 0.42)',
  ripple: 'rgba(21, 25, 26, 0.08)',
  rippleOnPrimary: 'rgba(255, 255, 255, 0.2)',
  knob: '#FFFFFF',
  navBar: '#15191A',
  navInk: '#A4ADA7',
  navInkActive: '#62C595',
  navRipple: 'rgba(236, 239, 234, 0.14)',
  chart: ['#1E6B4A', '#D9822B', '#3B5BDB', '#C9443A', '#8E5BC9', '#2A9BA8', '#C7A82C', '#D0628E'],
};

const dark: FernColors = {
  bg: '#0E1311',
  surface: '#161C19',
  surfaceAlt: '#1F2723',
  surfaceRaised: '#1A211E',
  border: '#27312C',
  borderStrong: '#36433C',

  text: '#ECEFEA',
  textMuted: '#A4ADA7',
  textSubtle: '#878F8A',

  primary: '#62C595',
  primaryPressed: '#4FB283',
  onPrimary: '#06261A',
  primarySoft: '#183A2B',
  onPrimarySoft: '#A9E4C6',

  accent: '#E6B04E',
  accentSoft: '#382C14',
  onAccentSoft: '#F3D79E',

  income: '#62C595',
  incomeSoft: '#183A2B',
  expense: '#FF7B6F',
  expenseSoft: '#3D1F1C',
  transfer: '#8EA3FF',
  transferSoft: '#1F2648',

  danger: '#FF7B6F',
  dangerSoft: '#3D1F1C',
  onDanger: '#2A0A07',

  scrim: 'rgba(0, 0, 0, 0.6)',
  ripple: 'rgba(236, 239, 234, 0.10)',
  rippleOnPrimary: 'rgba(6, 38, 26, 0.16)',
  knob: '#FFFFFF',
  navBar: '#222B26',
  navInk: '#A4ADA7',
  navInkActive: '#62C595',
  navRipple: 'rgba(236, 239, 234, 0.12)',
  chart: ['#62C595', '#F0A35A', '#8EA3FF', '#FF7B6F', '#C49BF2', '#5CC9D4', '#E6CB5C', '#F290B8'],
};

const amoled: FernColors = {
  ...dark,
  bg: '#000000',
  surface: '#0C100E',
  surfaceAlt: '#161C19',
  surfaceRaised: '#111613',
  border: '#1D2521',
  borderStrong: '#2C3732',
  navBar: '#161C19',
};

export const palettes: Readonly<Record<FernMode, FernColors>> = { light, dark, amoled };

// ---------------------------------------------------------------- type

/** Font family per weight: Manrope, embedded at build time (`expo-font` plugin in app.json; on Android the file name is the family). */
export const fontFamily = {
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
} as const;

function t(family: string, fontSize: number, lineHeight: number, letterSpacing = 0): TextStyle {
  return { fontFamily: family, fontSize, lineHeight, letterSpacing };
}

/**
 * Type scale. `display`/`amount*` use tabular numerals (set in `FText`) so amounts don't jitter while typing.
 */
export const type = {
  display: t(fontFamily.extrabold, 40, 46, -1.2),
  h1: t(fontFamily.bold, 28, 34, -0.6),
  h2: t(fontFamily.bold, 22, 28, -0.3),
  h3: t(fontFamily.bold, 18, 24, -0.2),
  body: t(fontFamily.medium, 15, 22),
  bodyStrong: t(fontFamily.bold, 15, 22),
  label: t(fontFamily.semibold, 13, 18, 0.1),
  caption: t(fontFamily.medium, 12, 16, 0.1),
  overline: { ...t(fontFamily.bold, 11, 14, 0.9), textTransform: 'uppercase' },
  amountXL: t(fontFamily.extrabold, 40, 46, -1.2),
  amountL: t(fontFamily.bold, 24, 30, -0.5),
  amountM: t(fontFamily.bold, 16, 22, -0.1),
  amountS: t(fontFamily.semibold, 13, 18),
} as const satisfies Record<string, TextStyle>;

export type FernType = keyof typeof type;

// ---------------------------------------------------------------- layout

/** 4-pt spacing scale. `gutter` is the horizontal screen padding; `fabClearance` the space kept under a FAB. */
export const space = {
  xxs: 2,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  gutter: 20,
  /** bottom padding of scrolling content under a `Fab` (or the bottom bar's raised action), so the last row clears it */
  fabClearance: 120,
} as const;

export const radius = {
  xs: 6,
  s: 10,
  m: 14,
  l: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * Corner radius of a square icon tile of `size` dp (`ItemIcon`, `IconTile`, the `ListRow` icon tile, skeleton tiles):
 * up to 36 dp → `s`, up to 52 dp → `m`, bigger → `l`. One radius per size, so tiles of the same size match everywhere.
 */
export function tileRadius(size: number): number {
  return size <= 36 ? radius.s : size <= 52 ? radius.m : radius.l;
}

/** Height of every single-line form field (`TextField`, `SearchField`, picker fields like `AccountField`). */
export const fieldHeight = 52;

/** Minimum touch target (Android guideline). */
export const touch = 48;

export const elevation = {
  none: {} as ViewStyle,
  /** FAB, floating bars */
  float: {
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  } as ViewStyle,
  /** sheets, dialogs */
  overlay: {
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -2 },
  } as ViewStyle,
} as const;

// ---------------------------------------------------------------- motion

export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
  /** react-native-reanimated `withSpring` configs */
  spring: {
    snappy: { damping: 26, stiffness: 320, mass: 1 },
    gentle: { damping: 22, stiffness: 190, mass: 1 },
    bouncy: { damping: 14, stiffness: 220, mass: 1 },
  },
  /** scale applied to pressables while pressed */
  pressScale: 0.97,
} as const;
