import type { ImageSourcePropType } from 'react-native';

/** One generated `R.drawable` entry (see scripts/gen-resources.mjs). */
export type DrawableEntry =
  | { kind: 'vector'; width: number; height: number; tint: string | null; svg: string }
  | { kind: 'bitmap'; source: ImageSourcePropType }
  | { kind: 'xml'; xml: string };
