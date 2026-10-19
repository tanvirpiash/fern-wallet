/**
 * Compose `DrawScope` -> recorded SVG primitives rendered with react-native-svg (see `Canvas`).
 * Coordinates are in px like Compose; the renderer scales px -> dp by the device density.
 *
 *   Canvas(Modifier.size(200.dp)) { drawArc(color, startAngle, sweep, useCenter = true) }
 *   -> <Canvas modifier={Modifier.size(200)} onDraw={(s) => { s.drawArc({ color, startAngle, sweepAngle: sweep, useCenter: true }) }} />
 */
import { PixelRatio } from 'react-native';
import type { ComposeColor } from './graphics';
import { CornerRadius, Offset, PathEffect, Size, StrokeCap } from './graphics';

export class Stroke {
  constructor(
    readonly width: number = 0,
    readonly cap: StrokeCap = StrokeCap.Butt,
    readonly pathEffect: PathEffect | null = null,
  ) {}
}

export const Fill = 'fill' as const;
export type DrawStyle = Stroke | typeof Fill;

export type DrawOp =
  | {
      op: 'rect';
      color: ComposeColor;
      x: number;
      y: number;
      w: number;
      h: number;
      rx: number;
      ry: number;
      style: DrawStyle;
      alpha: number;
    }
  | { op: 'circle'; color: ComposeColor; cx: number; cy: number; r: number; style: DrawStyle; alpha: number }
  | {
      op: 'arc';
      color: ComposeColor;
      x: number;
      y: number;
      w: number;
      h: number;
      startAngle: number;
      sweepAngle: number;
      useCenter: boolean;
      style: DrawStyle;
      alpha: number;
    }
  | {
      op: 'line';
      color: ComposeColor;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      strokeWidth: number;
      cap: StrokeCap;
      pathEffect: PathEffect | null;
      alpha: number;
    }
  | { op: 'path'; color: ComposeColor; d: string; style: DrawStyle; alpha: number }
  | {
      op: 'text';
      text: string;
      x: number;
      y: number;
      color: string;
      size: number;
      anchor: 'start' | 'middle' | 'end';
      bold: boolean;
    };

/** `androidx.compose.ui.graphics.Path` */
export class Path {
  private readonly cmds: string[] = [];

  moveTo(x: number, y: number): void {
    this.cmds.push(`M${x} ${y}`);
  }

  lineTo(x: number, y: number): void {
    this.cmds.push(`L${x} ${y}`);
  }

  relativeLineTo(dx: number, dy: number): void {
    this.cmds.push(`l${dx} ${dy}`);
  }

  quadraticBezierTo(x1: number, y1: number, x2: number, y2: number): void {
    this.cmds.push(`Q${x1} ${y1} ${x2} ${y2}`);
  }

  cubicTo(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
    this.cmds.push(`C${x1} ${y1} ${x2} ${y2} ${x3} ${y3}`);
  }

  close(): void {
    this.cmds.push('Z');
  }

  reset(): void {
    this.cmds.length = 0;
  }

  toSvg(): string {
    return this.cmds.join(' ');
  }
}

/** Minimal `android.graphics.Paint` for `nativeCanvas.drawText`. */
export class Paint {
  color = -16777216;
  textSize = 12;
  textAlign: 'LEFT' | 'CENTER' | 'RIGHT' = 'LEFT';
  isAntiAlias = true;
  isFakeBoldText = false;
  typeface: unknown = null;

  /** Approximation of `Paint.measureText` (average glyph width ≈ 0.55em). */
  measureText(text: string): number {
    return text.length * this.textSize * 0.55;
  }
}

export class DrawScope {
  readonly ops: DrawOp[] = [];
  readonly density = PixelRatio.get();

  constructor(readonly size: Size) {}

  get center(): Offset {
    return new Offset(this.size.width / 2, this.size.height / 2);
  }

  /** `16.dp.toPx()` -> `scope.toPx(16)` */
  toPx(dp: number): number {
    return dp * this.density;
  }

  toDp(px: number): number {
    return px / this.density;
  }

  drawRect(p: { color: ComposeColor; topLeft?: Offset; size?: Size; style?: DrawStyle; alpha?: number }): void {
    const tl = p.topLeft ?? Offset.Zero;
    const s = p.size ?? new Size(this.size.width - tl.x, this.size.height - tl.y);
    this.ops.push({
      op: 'rect',
      color: p.color,
      x: tl.x,
      y: tl.y,
      w: s.width,
      h: s.height,
      rx: 0,
      ry: 0,
      style: p.style ?? Fill,
      alpha: p.alpha ?? 1,
    });
  }

  drawRoundRect(p: {
    color: ComposeColor;
    topLeft?: Offset;
    size?: Size;
    cornerRadius?: CornerRadius;
    style?: DrawStyle;
    alpha?: number;
  }): void {
    const tl = p.topLeft ?? Offset.Zero;
    const s = p.size ?? new Size(this.size.width - tl.x, this.size.height - tl.y);
    const cr = p.cornerRadius ?? new CornerRadius(0);
    this.ops.push({
      op: 'rect',
      color: p.color,
      x: tl.x,
      y: tl.y,
      w: s.width,
      h: s.height,
      rx: cr.x,
      ry: cr.y,
      style: p.style ?? Fill,
      alpha: p.alpha ?? 1,
    });
  }

  drawCircle(p: { color: ComposeColor; radius?: number; center?: Offset; style?: DrawStyle; alpha?: number }): void {
    const c = p.center ?? this.center;
    this.ops.push({
      op: 'circle',
      color: p.color,
      cx: c.x,
      cy: c.y,
      r: p.radius ?? this.size.minDimension / 2,
      style: p.style ?? Fill,
      alpha: p.alpha ?? 1,
    });
  }

  drawArc(p: {
    color: ComposeColor;
    startAngle: number;
    sweepAngle: number;
    useCenter: boolean;
    topLeft?: Offset;
    size?: Size;
    style?: DrawStyle;
    alpha?: number;
  }): void {
    const tl = p.topLeft ?? Offset.Zero;
    const s = p.size ?? new Size(this.size.width - tl.x, this.size.height - tl.y);
    this.ops.push({
      op: 'arc',
      color: p.color,
      x: tl.x,
      y: tl.y,
      w: s.width,
      h: s.height,
      startAngle: p.startAngle,
      sweepAngle: p.sweepAngle,
      useCenter: p.useCenter,
      style: p.style ?? Fill,
      alpha: p.alpha ?? 1,
    });
  }

  drawLine(p: {
    color: ComposeColor;
    start: Offset;
    end: Offset;
    strokeWidth?: number;
    cap?: StrokeCap;
    pathEffect?: PathEffect | null;
    alpha?: number;
  }): void {
    this.ops.push({
      op: 'line',
      color: p.color,
      x1: p.start.x,
      y1: p.start.y,
      x2: p.end.x,
      y2: p.end.y,
      strokeWidth: p.strokeWidth ?? 0,
      cap: p.cap ?? StrokeCap.Butt,
      pathEffect: p.pathEffect ?? null,
      alpha: p.alpha ?? 1,
    });
  }

  drawPath(p: { path: Path; color: ComposeColor; style?: DrawStyle; alpha?: number }): void {
    this.ops.push({ op: 'path', color: p.color, d: p.path.toSvg(), style: p.style ?? Fill, alpha: p.alpha ?? 1 });
  }

  /** `drawIntoCanvas { it.nativeCanvas.drawText(text, x, y, paint) }` */
  drawIntoCanvas(
    block: (canvas: { nativeCanvas: { drawText: (text: string, x: number, y: number, paint: Paint) => void } }) => void,
  ): void {
    block({
      nativeCanvas: {
        drawText: (text, x, y, paint) => {
          const argb = paint.color >>> 0;
          const color = `rgba(${(argb >>> 16) & 255}, ${(argb >>> 8) & 255}, ${argb & 255}, ${((argb >>> 24) & 255) / 255})`;
          this.ops.push({
            op: 'text',
            text,
            x,
            y,
            color,
            size: paint.textSize,
            anchor: paint.textAlign === 'CENTER' ? 'middle' : paint.textAlign === 'RIGHT' ? 'end' : 'start',
            bold: paint.isFakeBoldText,
          });
        },
      },
    });
  }
}
