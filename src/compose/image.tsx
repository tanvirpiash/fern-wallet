/**
 * painterResource / Image / Icon / ImageVector / Icons.*
 *
 *   Icon(painter = painterResource(id = R.drawable.ic_x), contentDescription = null, tint = c)
 *   -> <Icon painter={painterResource(R.drawable.ic_x)} contentDescription={null} tint={c} />
 *   Image(painterResource(R.drawable.x), contentDescription, colorFilter = ColorFilter.tint(c), contentScale = ContentScale.Fit)
 *   -> <Image painter={painterResource(R.drawable.x)} contentDescription={…} colorFilter={ColorFilter.tint(c)} contentScale={ContentScale.Fit} />
 *   Icon(Icons.Default.ArrowBack, …)  -> <Icon imageVector={Icons.Default.ArrowBack} … />
 */
import React, { type ReactNode } from 'react';
import { Image as RNImage, View, type ImageStyle, type ImageSourcePropType } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { drawables } from '@ivy/R/drawables';
import type { DrawableEntry } from '@ivy/android/res/DrawableEntry';
import { LocalContentColor } from './text';
import { Alignment } from './ui/Alignment';
import { Color, ColorFilter, type ComposeColor } from './ui/graphics';
import { Modifier, type ModifierImpl } from './ui/Modifier';
import { ModifiedView } from './ui/ModifiedView';

export class Painter {
  constructor(
    readonly entry: DrawableEntry,
    readonly name: string,
  ) {}

  /** intrinsic size in dp (vectors); bitmaps report NaN (sized by layout) */
  get intrinsicWidth(): number {
    return this.entry.kind === 'vector' ? this.entry.width : Number.NaN;
  }

  get intrinsicHeight(): number {
    return this.entry.kind === 'vector' ? this.entry.height : Number.NaN;
  }
}

const painterCache = new Map<string, Painter>();

/** `painterResource(id = R.drawable.x)` */
export function painterResource(id: string): Painter {
  let p = painterCache.get(id);
  if (!p) {
    const entry = drawables[id];
    if (!entry) throw new Error(`Resources.NotFoundException: Drawable ${id}`);
    p = new Painter(entry, id);
    painterCache.set(id, p);
  }
  return p;
}

/** `context.resources.getIdentifier(name, "drawable", packageName)` -> id or `0`/null */
export function drawableIdentifier(name: string): string | null {
  return drawables[name] ? name : null;
}

/** Material icon (`ImageVector`) as a 24x24 SVG path. */
export class ImageVector {
  constructor(
    readonly name: string,
    readonly pathData: string,
    readonly autoMirrored = false,
  ) {}

  toPainter(): Painter {
    return new Painter(
      {
        kind: 'vector',
        width: 24,
        height: 24,
        tint: null,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill="#000000" d="${this.pathData}"/></svg>`,
      },
      this.name,
    );
  }
}

/** `rememberVectorPainter(imageVector)` */
export function rememberVectorPainter(image: ImageVector): Painter {
  return image.toPainter();
}

const MaterialIcons = {
  ArrowBack: new ImageVector('ArrowBack', 'M20,11H7.83l5.59,-5.59L12,4l-8,8 8,8 1.41,-1.41L7.83,13H20v-2z', true),
  ArrowForward: new ImageVector('ArrowForward', 'M12,4l-1.41,1.41L16.17,11H4v2h12.17l-5.58,5.59L12,20l8,-8z', true),
  Star: new ImageVector(
    'Star',
    'M12,17.27L18.18,21l-1.64,-7.03L22,9.24l-7.19,-0.61L12,2 9.19,8.63 2,9.24l5.46,4.73L5.82,21z',
  ),
  Warning: new ImageVector('Warning', 'M1,21h22L12,2 1,21zM13,18h-2v-2h2v2zM13,14h-2v-4h2v4z'),
  Done: new ImageVector('Done', 'M9,16.2L4.8,12l-1.4,1.4L9,19 21,7l-1.4,-1.4L9,16.2z'),
  Check: new ImageVector('Check', 'M9,16.17L4.83,12l-1.42,1.41L9,19 21,7l-1.41,-1.41z'),
  Close: new ImageVector(
    'Close',
    'M19,6.41L17.59,5 12,10.59 6.41,5 5,6.41 10.59,12 5,17.59 6.41,19 12,13.41 17.59,19 19,17.59 13.41,12z',
  ),
  Add: new ImageVector('Add', 'M19,13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z'),
  Delete: new ImageVector(
    'Delete',
    'M6,19c0,1.1 0.9,2 2,2h8c1.1,0 2,-0.9 2,-2V7H6v12zM19,4h-3.5l-1,-1h-5l-1,1H5v2h14V4z',
  ),
  Refresh: new ImageVector(
    'Refresh',
    'M17.65,6.35C16.2,4.9 14.21,4 12,4c-4.42,0 -7.99,3.58 -7.99,8s3.57,8 7.99,8c3.73,0 6.84,-2.55 7.73,-6h-2.08c-0.82,2.33 -3.04,4 -5.65,4 -3.31,0 -6,-2.69 -6,-6s2.69,-6 6,-6c1.66,0 3.14,0.69 4.22,1.78L13,11h7V4l-2.35,2.35z',
  ),
  Restore: new ImageVector(
    'Restore',
    'M13,3c-4.97,0 -9,4.03 -9,9L1,12l3.89,3.89 0.07,0.14L9,12L6,12c0,-3.87 3.13,-7 7,-7s7,3.13 7,7 -3.13,7 -7,7c-1.93,0 -3.68,-0.79 -4.94,-2.06l-1.42,1.42C8.27,19.99 10.51,21 13,21c4.97,0 9,-4.03 9,-9s-4.03,-9 -9,-9zM12,8v5l4.28,2.54 0.72,-1.21 -3.5,-2.08L13.5,8L12,8z',
  ),
  CopyAll: new ImageVector(
    'CopyAll',
    'M18,2H9C7.9,2,7,2.9,7,4v12c0,1.1,0.9,2,2,2h9c1.1,0,2-0.9,2-2V4C20,2.9,19.1,2,18,2z M18,16H9V4h9V16z M3,15v-2h2v2H3z M3,9.5h2v2H3V9.5z M10,20h2v2h-2V20z M3,18.5v-2h2v2H3z M5,22c-1.1,0-2-0.9-2-2h2V22z M8.5,22h-2v-2h2V22z M13.5,22L13.5,22l0-2h2v0C15.5,21.1,14.6,22,13.5,22z M5,6L5,6l0,2H3v0C3,6.9,3.9,6,5,6z',
  ),
  CloudUpload: new ImageVector(
    'CloudUpload',
    'M19.35,10.04C18.67,6.59 15.64,4 12,4 9.11,4 6.6,5.64 5.35,8.04 2.34,8.36 0,10.91 0,14c0,3.31 2.69,6 6,6h13c2.76,0 5,-2.24 5,-5 0,-2.64 -2.05,-4.78 -4.65,-4.96zM14,13v4h-4v-4H7l5,-5 5,5h-3z',
  ),
  CloudOff: new ImageVector(
    'CloudOff',
    'M19.35,10.04C18.67,6.59 15.64,4 12,4c-1.48,0 -2.85,0.43 -4.01,1.17l1.46,1.46C10.21,6.23 11.08,6 12,6c3.04,0 5.5,2.46 5.5,5.5v0.5H19c1.66,0 3,1.34 3,3 0,1.13 -0.64,2.11 -1.56,2.62l1.45,1.45C23.16,18.16 24,16.68 24,15c0,-2.64 -2.05,-4.78 -4.65,-4.96zM3,5.27l2.75,2.74C2.56,8.15 0,10.77 0,14c0,3.31 2.69,6 6,6h11.73l2,2L21,20.73 4.27,4 3,5.27zM7.73,10l8,8H6c-2.21,0 -4,-1.79 -4,-4s1.79,-4 4,-4h1.73z',
  ),
  CloudDone: new ImageVector(
    'CloudDone',
    'M19.35,10.04C18.67,6.59 15.64,4 12,4 9.11,4 6.6,5.64 5.35,8.04 2.34,8.36 0,10.91 0,14c0,3.31 2.69,6 6,6h13c2.76,0 5,-2.24 5,-5 0,-2.64 -2.05,-4.78 -4.65,-4.96zM10,17l-3.5,-3.5 1.41,-1.41L10,14.17 15.18,9l1.41,1.41L10,17z',
  ),
  MoreVert: new ImageVector(
    'MoreVert',
    'M12,8c1.1,0 2,-0.9 2,-2s-0.9,-2 -2,-2 -2,0.9 -2,2 0.9,2 2,2zM12,10c-1.1,0 -2,0.9 -2,2s0.9,2 2,2 2,-0.9 2,-2 -0.9,-2 -2,-2zM12,16c-1.1,0 -2,0.9 -2,2s0.9,2 2,2 2,-0.9 2,-2 -0.9,-2 -2,-2z',
  ),
  Info: new ImageVector(
    'Info',
    'M12,2C6.48,2 2,6.48 2,12s4.48,10 10,10 10,-4.48 10,-10S17.52,2 12,2zM13,17h-2v-6h2v6zM13,9h-2V7h2v2z',
  ),
  KeyboardArrowDown: new ImageVector(
    'KeyboardArrowDown',
    'M7.41,8.59L12,13.17l4.59,-4.58L18,10l-6,6 -6,-6 1.41,-1.41z',
  ),
  KeyboardArrowUp: new ImageVector('KeyboardArrowUp', 'M7.41,15.41L12,10.83l4.59,4.58L18,14l-6,-6 -6,6z'),
  Settings: new ImageVector(
    'Settings',
    'M19.14,12.94c0.04,-0.3 0.06,-0.61 0.06,-0.94c0,-0.32 -0.02,-0.64 -0.07,-0.94l2.03,-1.58c0.18,-0.14 0.23,-0.41 0.12,-0.61l-1.92,-3.32c-0.12,-0.22 -0.37,-0.29 -0.59,-0.22l-2.39,0.96c-0.5,-0.38 -1.03,-0.7 -1.62,-0.94L14.4,2.81c-0.04,-0.24 -0.24,-0.41 -0.48,-0.41h-3.84c-0.24,0 -0.43,0.17 -0.47,0.41L9.25,5.35C8.66,5.59 8.12,5.92 7.63,6.29L5.24,5.33c-0.22,-0.08 -0.47,0 -0.59,0.22L2.74,8.87C2.62,9.08 2.66,9.34 2.86,9.48l2.03,1.58C4.84,11.36 4.8,11.69 4.8,12s0.02,0.64 0.07,0.94l-2.03,1.58c-0.18,0.14 -0.23,0.41 -0.12,0.61l1.92,3.32c0.12,0.22 0.37,0.29 0.59,0.22l2.39,-0.96c0.5,0.38 1.03,0.7 1.62,0.94l0.36,2.54c0.05,0.24 0.24,0.41 0.48,0.41h3.84c0.24,0 0.44,-0.17 0.47,-0.41l0.36,-2.54c0.59,-0.24 1.13,-0.56 1.62,-0.94l2.39,0.96c0.22,0.08 0.47,0 0.59,-0.22l1.92,-3.32c0.12,-0.22 0.07,-0.47 -0.12,-0.61L19.14,12.94zM12,15.6c-1.98,0 -3.6,-1.62 -3.6,-3.6s1.62,-3.6 3.6,-3.6s3.6,1.62 3.6,3.6S13.98,15.6 12,15.6z',
  ),
};

/** `Icons.Default.X` / `Icons.Filled.X` / `Icons.Rounded.X` / `Icons.AutoMirrored.Filled.X` / `Icons.Outlined.X` */
export const Icons = {
  Default: MaterialIcons,
  Filled: MaterialIcons,
  Rounded: MaterialIcons,
  Outlined: MaterialIcons,
  Sharp: MaterialIcons,
  AutoMirrored: { Filled: MaterialIcons, Default: MaterialIcons, Rounded: MaterialIcons },
};

// ---------------------------------------------------------------- tinting

const tintCache = new Map<string, string>();

/** Compose SrcIn tint: every painted color becomes `tint`, keeping per-element opacity. */
function tintSvg(svg: string, tint: ComposeColor): string {
  const key = `${tint.toHex()}|${svg}`;
  const cached = tintCache.get(key);
  if (cached) return cached;
  const hex = tint.toHex();
  const out = svg
    .replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${hex}"`)
    .replace(/stop-color="[^"]*"/g, `stop-color="${hex}"`);
  tintCache.set(key, out);
  return out;
}

function svgFor(entry: Extract<DrawableEntry, { kind: 'vector' }>, tint: ComposeColor | null): string {
  if (tint && tint.isSpecified) return tintSvg(entry.svg, tint);
  if (entry.tint) return tintSvg(entry.svg, Color.parse(entry.tint));
  return entry.svg;
}

// ---------------------------------------------------------------- ContentScale

export enum ContentScale {
  Fit = 'Fit',
  Crop = 'Crop',
  FillBounds = 'FillBounds',
  FillWidth = 'FillWidth',
  FillHeight = 'FillHeight',
  Inside = 'Inside',
  None = 'None',
}

/** Compose `ContentScale` → RN `resizeMode`. NOTE(port): FillWidth/FillHeight approximate as `cover`, Inside as `contain`. */
const RN_RESIZE_MODE: Record<ContentScale, NonNullable<ImageStyle['resizeMode']>> = {
  [ContentScale.Fit]: 'contain',
  [ContentScale.Crop]: 'cover',
  [ContentScale.FillBounds]: 'stretch',
  [ContentScale.FillWidth]: 'cover',
  [ContentScale.FillHeight]: 'cover',
  [ContentScale.Inside]: 'contain',
  [ContentScale.None]: 'center',
};

/** Compose `ContentScale` → SVG `preserveAspectRatio`. */
function svgAspect(contentScale: ContentScale | undefined): string {
  switch (contentScale == null ? ContentScale.Fit : RN_RESIZE_MODE[contentScale]) {
    case 'stretch':
      return 'none';
    case 'cover':
      return 'xMidYMid slice';
    default:
      return 'xMidYMid meet';
  }
}

// ---------------------------------------------------------------- Image / Icon

export interface ImageProps {
  painter?: Painter;
  imageVector?: ImageVector;
  bitmap?: ImageSourcePropType;
  contentDescription?: string | null;
  modifier?: ModifierImpl;
  alignment?: Alignment;
  contentScale?: ContentScale;
  alpha?: number;
  colorFilter?: ColorFilter | null;
}

function hasSize(modifier: ModifierImpl): { w: boolean; h: boolean } {
  let w = false;
  let h = false;
  for (const el of modifier.elements) {
    if (el.t === 'size') {
      if (el.width != null) w = true;
      if (el.height != null) h = true;
    } else if (el.t === 'fillMaxWidth') w = true;
    else if (el.t === 'fillMaxHeight') h = true;
    else if (el.t === 'weight' || el.t === 'matchParentSize') {
      w = true;
      h = true;
    } else if (el.t === 'aspectRatio') {
      if (w) h = true;
      else if (h) w = true;
    }
  }
  return { w, h };
}

function PainterView({
  painter,
  modifier,
  tint,
  contentScale = ContentScale.Fit,
  alpha = 1,
}: {
  painter: Painter;
  modifier: ModifierImpl;
  tint: ComposeColor | null;
  contentScale?: ContentScale;
  alpha?: number;
}): ReactNode {
  const sized = hasSize(modifier);
  const entry = painter.entry;
  // Intrinsic size (vector width/height) is used for any axis the modifier doesn't constrain.
  const intrinsic =
    entry.kind === 'vector'
      ? Modifier.size(sized.w ? Number.NaN : entry.width, sized.h ? Number.NaN : entry.height)
      : Modifier;
  const finalModifier = modifier.then(intrinsic);

  return (
    <ModifiedView
      modifier={finalModifier}
      leaf={() => {
        if (entry.kind === 'vector') {
          return (
            <View style={{ flexGrow: 1, alignSelf: 'stretch', opacity: alpha }} pointerEvents="none">
              <SvgXml
                xml={svgFor(entry, tint)}
                width="100%"
                height="100%"
                preserveAspectRatio={svgAspect(contentScale)}
              />
            </View>
          );
        }
        if (entry.kind === 'bitmap') {
          const style: ImageStyle = {
            flexGrow: 1,
            alignSelf: 'stretch',
            width: '100%',
            height: '100%',
            opacity: alpha,
            ...(tint && tint.isSpecified ? { tintColor: tint.toRN() } : {}),
          };
          return (
            <RNImage
              source={entry.source}
              style={style}
              resizeMode={contentScale == null ? undefined : RN_RESIZE_MODE[contentScale]}
            />
          );
        }
        return null;
      }}
    />
  );
}

export function Image({
  painter,
  imageVector,
  bitmap,
  modifier = Modifier,
  contentScale,
  alpha,
  colorFilter,
}: ImageProps): ReactNode {
  if (bitmap) {
    return (
      <ModifiedView
        modifier={modifier}
        leaf={() => (
          <RNImage
            source={bitmap}
            style={{ flexGrow: 1, alignSelf: 'stretch', opacity: alpha }}
            resizeMode={RN_RESIZE_MODE[contentScale ?? ContentScale.Fit]}
          />
        )}
      />
    );
  }
  const p = painter ?? imageVector?.toPainter();
  if (!p) return null;
  return (
    <PainterView
      painter={p}
      modifier={modifier}
      tint={colorFilter?.tintColor ?? null}
      contentScale={contentScale}
      alpha={alpha}
    />
  );
}

export interface IconProps {
  painter?: Painter;
  imageVector?: ImageVector;
  contentDescription?: string | null;
  modifier?: ModifierImpl;
  tint?: ComposeColor;
}

/** Material `Icon`: default tint = `LocalContentColor`; `Color.Unspecified` keeps original colors. Default size = intrinsic (24dp for ImageVector). */
export function Icon({ painter, imageVector, modifier = Modifier, tint }: IconProps): ReactNode {
  const contentColor = LocalContentColor.current;
  const t = tint ?? contentColor;
  const p = painter ?? imageVector?.toPainter();
  if (!p) return null;
  return <PainterView painter={p} modifier={modifier} tint={t.isSpecified ? t : null} />;
}
