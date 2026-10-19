/**
 * androidx.compose.ui.graphics + geometry + unit equivalents.
 *
 *   Color(0xFF6B4DFF)               -> Color(0xFF6B4DFF)
 *   Color(red, green, blue)         -> Color.rgb(r, g, b) (Int 0..255) / Color.fromFloats(r, g, b, a)
 *   color.copy(alpha = 0.5f)        -> color.copy({ alpha: 0.5 })
 *   color.toArgb()                  -> color.toArgb()            (signed 32-bit Int, as stored in the DB)
 *   Color(argbInt)                  -> Color(argbInt)            (accepts signed ints from the DB too)
 *   16.dp / 14.sp                   -> 16 / 14                   (React Native units are dp; fontSize scales like sp)
 *   Dp.Unspecified                  -> Dp.Unspecified (NaN)
 */

export type Dp = number;
export const Dp = {
  Unspecified: Number.NaN,
  Infinity: Number.POSITIVE_INFINITY,
  Hairline: 0,
};
export type TextUnit = number;
export const TextUnit = { Unspecified: Number.NaN };

export class ComposeColor {
  /** components in 0..1 */
  constructor(
    readonly red: number,
    readonly green: number,
    readonly blue: number,
    readonly alpha: number = 1,
  ) {}

  copy(p: { alpha?: number; red?: number; green?: number; blue?: number }): ComposeColor {
    return new ComposeColor(p.red ?? this.red, p.green ?? this.green, p.blue ?? this.blue, p.alpha ?? this.alpha);
  }

  /** Kotlin `Color.toArgb(): Int` — signed 32-bit like Android. */
  toArgb(): number {
    const a = Math.round(this.alpha * 255);
    const r = Math.round(this.red * 255);
    const g = Math.round(this.green * 255);
    const b = Math.round(this.blue * 255);
    return (a << 24) | (r << 16) | (g << 8) | b | 0;
  }

  /** `Color.luminance()` (sRGB relative luminance, like Compose) */
  luminance(): number {
    const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    return 0.2126 * lin(this.red) + 0.7152 * lin(this.green) + 0.0722 * lin(this.blue);
  }

  get isSpecified(): boolean {
    return !Number.isNaN(this.red);
  }

  get isUnspecified(): boolean {
    return Number.isNaN(this.red);
  }

  /** React Native color string */
  toRN(): string {
    if (this.isUnspecified) return 'transparent';
    const r = Math.round(this.red * 255);
    const g = Math.round(this.green * 255);
    const b = Math.round(this.blue * 255);
    return this.alpha >= 1
      ? `rgb(${r}, ${g}, ${b})`
      : `rgba(${r}, ${g}, ${b}, ${Math.round(this.alpha * 1000) / 1000})`;
  }

  /** #RRGGBB hex (for SVG attributes) */
  toHex(): string {
    const h = (c: number) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, '0');
    return `#${h(this.red)}${h(this.green)}${h(this.blue)}`.toUpperCase();
  }

  equals(other: unknown): boolean {
    return (
      other instanceof ComposeColor &&
      other.red === this.red &&
      other.green === this.green &&
      other.blue === this.blue &&
      other.alpha === this.alpha
    );
  }

  toString(): string {
    return `Color(${this.red}, ${this.green}, ${this.blue}, ${this.alpha})`;
  }
}

export type Color = ComposeColor;

function fromArgb(argb: number): ComposeColor {
  const v = argb >>> 0;
  return new ComposeColor(
    ((v >>> 16) & 0xff) / 255,
    ((v >>> 8) & 0xff) / 255,
    (v & 0xff) / 255,
    ((v >>> 24) & 0xff) / 255,
  );
}

/** `Color(0xAARRGGBB)` / `Color(argbInt)` */
export const Color = Object.assign((argb: number): ComposeColor => fromArgb(argb), {
  /** `Color(red: Int, green: Int, blue: Int, alpha: Int = 255)` */
  rgb(red: number, green: number, blue: number, alpha = 255): ComposeColor {
    return new ComposeColor(red / 255, green / 255, blue / 255, alpha / 255);
  },
  /** `Color(red: Float, green: Float, blue: Float, alpha: Float = 1f)` */
  fromFloats(red: number, green: number, blue: number, alpha = 1): ComposeColor {
    return new ComposeColor(red, green, blue, alpha);
  },
  /** android.graphics.Color.parseColor("#RRGGBB" | "#AARRGGBB") */
  parse(hex: string): ComposeColor {
    let h = hex.replace('#', '');
    if (h.length === 6) h = 'FF' + h;
    return fromArgb(parseInt(h, 16));
  },
  Black: fromArgb(0xff000000),
  DarkGray: fromArgb(0xff444444),
  Gray: fromArgb(0xff888888),
  LightGray: fromArgb(0xffcccccc),
  White: fromArgb(0xffffffff),
  Red: fromArgb(0xffff0000),
  Green: fromArgb(0xff00ff00),
  Blue: fromArgb(0xff0000ff),
  Yellow: fromArgb(0xffffff00),
  Cyan: fromArgb(0xff00ffff),
  Magenta: fromArgb(0xffff00ff),
  Transparent: fromArgb(0x00000000),
  Unspecified: new ComposeColor(Number.NaN, Number.NaN, Number.NaN, Number.NaN),
});

/** `androidx.core.graphics.ColorUtils` / `android.graphics.Color` int helpers */
export const AndroidColor = {
  red: (argb: number) => (argb >>> 16) & 0xff,
  green: (argb: number) => (argb >>> 8) & 0xff,
  blue: (argb: number) => argb & 0xff,
  alpha: (argb: number) => (argb >>> 24) & 0xff,
  argb: (a: number, r: number, g: number, b: number) => (a << 24) | (r << 16) | (g << 8) | b | 0,
  rgb: (r: number, g: number, b: number) => (0xff << 24) | (r << 16) | (g << 8) | b | 0,
  parseColor: (hex: string) => Color.parse(hex).toArgb(),
  WHITE: -1,
  BLACK: -16777216,
  TRANSPARENT: 0,
};

/** `lerp(start, stop, fraction)` for colors */
export function lerpColor(start: ComposeColor, stop: ComposeColor, fraction: number): ComposeColor {
  const f = Math.max(0, Math.min(1, fraction));
  return new ComposeColor(
    start.red + (stop.red - start.red) * f,
    start.green + (stop.green - start.green) * f,
    start.blue + (stop.blue - start.blue) * f,
    start.alpha + (stop.alpha - start.alpha) * f,
  );
}

// ---------------------------------------------------------------- geometry

export class Offset {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}

  static readonly Zero = new Offset(0, 0);
  static readonly Infinite = new Offset(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  static readonly Unspecified = new Offset(Number.NaN, Number.NaN);

  plus(o: Offset): Offset {
    return new Offset(this.x + o.x, this.y + o.y);
  }

  minus(o: Offset): Offset {
    return new Offset(this.x - o.x, this.y - o.y);
  }

  times(f: number): Offset {
    return new Offset(this.x * f, this.y * f);
  }

  getDistance(): number {
    return Math.hypot(this.x, this.y);
  }
}

export class Size {
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  static readonly Zero = new Size(0, 0);

  copy(p: { width?: number; height?: number }): Size {
    return new Size(p.width ?? this.width, p.height ?? this.height);
  }

  get minDimension(): number {
    return Math.min(Math.abs(this.width), Math.abs(this.height));
  }

  get maxDimension(): number {
    return Math.max(Math.abs(this.width), Math.abs(this.height));
  }

  get center(): Offset {
    return new Offset(this.width / 2, this.height / 2);
  }
}

/** `IntSize` from `onSizeChanged` — values in px like Compose. */
export class IntSize {
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}

  static readonly Zero = new IntSize(0, 0);
}

export class IntOffset {
  constructor(
    readonly x: number,
    readonly y: number,
  ) {}

  static readonly Zero = new IntOffset(0, 0);
}

export class DpOffset {
  constructor(
    readonly x: Dp,
    readonly y: Dp,
  ) {}

  static readonly Zero = new DpOffset(0, 0);
}

export class DpSize {
  constructor(
    readonly width: Dp,
    readonly height: Dp,
  ) {}
}

export class CornerRadius {
  constructor(
    readonly x: number,
    readonly y: number = x,
  ) {}
}

export class Rect {
  constructor(
    readonly left: number,
    readonly top: number,
    readonly right: number,
    readonly bottom: number,
  ) {}

  get width(): number {
    return this.right - this.left;
  }

  get height(): number {
    return this.bottom - this.top;
  }
}

// ---------------------------------------------------------------- shapes

export interface CornerSizes {
  topStart: number;
  topEnd: number;
  bottomEnd: number;
  bottomStart: number;
  /** percent-based (CircleShape / RoundedCornerShape(50)) */
  percent?: boolean;
}

export abstract class Shape {
  abstract readonly corners: CornerSizes;

  /** React Native border radius style for a given resolved size. */
  toRadiusStyle(): {
    borderTopLeftRadius?: number | string;
    borderTopRightRadius?: number | string;
    borderBottomRightRadius?: number | string;
    borderBottomLeftRadius?: number | string;
  } {
    const c = this.corners;
    if (c.percent) {
      const p = (v: number) => `${v}%` as unknown as number;
      return {
        borderTopLeftRadius: p(c.topStart),
        borderTopRightRadius: p(c.topEnd),
        borderBottomRightRadius: p(c.bottomEnd),
        borderBottomLeftRadius: p(c.bottomStart),
      };
    }
    return {
      borderTopLeftRadius: c.topStart,
      borderTopRightRadius: c.topEnd,
      borderBottomRightRadius: c.bottomEnd,
      borderBottomLeftRadius: c.bottomStart,
    };
  }
}

export class RoundedCornerShapeImpl extends Shape {
  constructor(readonly corners: CornerSizes) {
    super();
  }

  copy(p: { topStart?: number; topEnd?: number; bottomEnd?: number; bottomStart?: number }): RoundedCornerShapeImpl {
    return new RoundedCornerShapeImpl({ ...this.corners, ...p });
  }
}

/**
 * `RoundedCornerShape(16.dp)` -> `RoundedCornerShape(16)`
 * `RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)` -> `RoundedCornerShape({ topStart: 24, topEnd: 24 })`
 * `RoundedCornerShape(50)` (percent Int) -> `RoundedCornerShape.percent(50)`
 */
export const RoundedCornerShape = Object.assign(
  (size: number | Partial<Omit<CornerSizes, 'percent'>>): RoundedCornerShapeImpl => {
    if (typeof size === 'number') {
      return new RoundedCornerShapeImpl({ topStart: size, topEnd: size, bottomEnd: size, bottomStart: size });
    }
    return new RoundedCornerShapeImpl({
      topStart: size.topStart ?? 0,
      topEnd: size.topEnd ?? 0,
      bottomEnd: size.bottomEnd ?? 0,
      bottomStart: size.bottomStart ?? 0,
    });
  },
  {
    percent(p: number): RoundedCornerShapeImpl {
      return new RoundedCornerShapeImpl({ topStart: p, topEnd: p, bottomEnd: p, bottomStart: p, percent: true });
    },
  },
);

export const CircleShape: Shape = RoundedCornerShape.percent(50);
export const RectangleShape: Shape = RoundedCornerShape(0);
/** CutCornerShape is approximated as rounded. */
export const CutCornerShape = RoundedCornerShape;

// ---------------------------------------------------------------- brush

export abstract class Brush {
  abstract toCss(): string;
  /** first color, used where a solid color is required */
  abstract get fallbackColor(): ComposeColor;

  static verticalGradient(
    colors: readonly ComposeColor[] | readonly (readonly [number, ComposeColor])[],
    startY = 0,
    endY = Number.POSITIVE_INFINITY,
  ): Brush {
    return new LinearGradient(normalizeStops(colors), 'to bottom', startY, endY);
  }

  static horizontalGradient(
    colors: readonly ComposeColor[] | readonly (readonly [number, ComposeColor])[],
    startX = 0,
    endX = Number.POSITIVE_INFINITY,
  ): Brush {
    return new LinearGradient(normalizeStops(colors), 'to right', startX, endX);
  }

  static linearGradient(
    colors: readonly ComposeColor[] | readonly (readonly [number, ComposeColor])[],
    start: Offset = Offset.Zero,
    end: Offset = Offset.Infinite,
  ): Brush {
    const dx = (Number.isFinite(end.x) ? end.x : 1) - start.x;
    const dy = (Number.isFinite(end.y) ? end.y : 1) - start.y;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    return new LinearGradient(normalizeStops(colors), `${deg}deg`, 0, Number.POSITIVE_INFINITY);
  }

  static radialGradient(colors: readonly ComposeColor[] | readonly (readonly [number, ComposeColor])[]): Brush {
    return new RadialGradient(normalizeStops(colors));
  }

  static sweepGradient(colors: readonly ComposeColor[]): Brush {
    return new RadialGradient(normalizeStops(colors));
  }
}

function normalizeStops(
  colors: readonly ComposeColor[] | readonly (readonly [number, ComposeColor])[],
): [number, ComposeColor][] {
  if (colors.length === 0) return [];
  if (colors[0] instanceof ComposeColor) {
    const cs = colors as readonly ComposeColor[];
    return cs.map((c, i) => [cs.length === 1 ? 0 : i / (cs.length - 1), c]);
  }
  return (colors as readonly (readonly [number, ComposeColor])[]).map(([p, c]) => [p, c]);
}

class LinearGradient extends Brush {
  constructor(
    readonly stops: [number, ComposeColor][],
    readonly direction: string,
    /** px offsets; Infinity = full size. Only full-size gradients are exact. */
    readonly start: number,
    readonly end: number,
  ) {
    super();
  }

  toCss(): string {
    const stops = this.stops.map(([p, c]) => {
      const pos =
        Number.isFinite(this.end) && this.end > 0
          ? `${Math.round(this.start + p * (this.end - this.start))}px`
          : `${Math.round(p * 1000) / 10}%`;
      return `${c.toRN()} ${pos}`;
    });
    return `linear-gradient(${this.direction}, ${stops.join(', ')})`;
  }

  get fallbackColor(): ComposeColor {
    return this.stops[0]?.[1] ?? Color.Transparent;
  }
}

class RadialGradient extends Brush {
  constructor(readonly stops: [number, ComposeColor][]) {
    super();
  }

  toCss(): string {
    return `radial-gradient(circle, ${this.stops.map(([p, c]) => `${c.toRN()} ${Math.round(p * 1000) / 10}%`).join(', ')})`;
  }

  get fallbackColor(): ComposeColor {
    return this.stops[0]?.[1] ?? Color.Transparent;
  }
}

export class SolidColor extends Brush {
  constructor(readonly value: ComposeColor) {
    super();
  }

  toCss(): string {
    return `linear-gradient(${this.value.toRN()}, ${this.value.toRN()})`;
  }

  get fallbackColor(): ComposeColor {
    return this.value;
  }
}

export class BorderStroke {
  constructor(
    readonly width: Dp,
    readonly brush: Brush | ComposeColor,
  ) {}

  copy(p: { width?: Dp; brush?: Brush | ComposeColor }): BorderStroke {
    return new BorderStroke(p.width ?? this.width, p.brush ?? this.brush);
  }
}

/** `ColorFilter.tint(color)` */
export class ColorFilter {
  private constructor(readonly tintColor: ComposeColor) {}

  static tint(color: ComposeColor): ColorFilter {
    return new ColorFilter(color);
  }
}

export enum StrokeCap {
  Butt = 'butt',
  Round = 'round',
  Square = 'square',
}

export enum StrokeJoin {
  Miter = 'miter',
  Round = 'round',
  Bevel = 'bevel',
}

export class PathEffect {
  private constructor(
    readonly intervals: number[],
    readonly phase: number,
  ) {}

  static dashPathEffect(intervals: number[], phase = 0): PathEffect {
    return new PathEffect(intervals, phase);
  }

  /** `PathEffect.cornerPathEffect(radius)` — not rendered (SVG has no equivalent); kept for API parity. */
  static cornerPathEffect(_radius: number): PathEffect | null {
    return null;
  }
}
