/** `Alignment`, `Arrangement`, `PaddingValues`. */
import type { ViewStyle } from 'react-native';
import type { Dp } from './graphics';

type FlexAlign = 'flex-start' | 'center' | 'flex-end';

function biasToFlex(bias: number): FlexAlign {
  return bias < 0 ? 'flex-start' : bias > 0 ? 'flex-end' : 'center';
}

/** 2D alignment (Box) or 1D (`Alignment.Horizontal` / `Alignment.Vertical`). `null` = unspecified axis. */
export class Alignment {
  constructor(
    readonly horizontalBias: number | null,
    readonly verticalBias: number | null,
  ) {}

  get horizontalFlex(): FlexAlign | undefined {
    return this.horizontalBias == null ? undefined : biasToFlex(this.horizontalBias);
  }

  get verticalFlex(): FlexAlign | undefined {
    return this.verticalBias == null ? undefined : biasToFlex(this.verticalBias);
  }

  static readonly TopStart = new Alignment(-1, -1);
  static readonly TopCenter = new Alignment(0, -1);
  static readonly TopEnd = new Alignment(1, -1);
  static readonly CenterStart = new Alignment(-1, 0);
  static readonly Center = new Alignment(0, 0);
  static readonly CenterEnd = new Alignment(1, 0);
  static readonly BottomStart = new Alignment(-1, 1);
  static readonly BottomCenter = new Alignment(0, 1);
  static readonly BottomEnd = new Alignment(1, 1);

  static readonly Start = new Alignment(-1, null);
  static readonly CenterHorizontally = new Alignment(0, null);
  static readonly End = new Alignment(1, null);
  static readonly Top = new Alignment(null, -1);
  static readonly CenterVertically = new Alignment(null, 0);
  static readonly Bottom = new Alignment(null, 1);
}

/** `BiasAlignment(h, v)` */
export function BiasAlignment(horizontalBias: number, verticalBias: number): Alignment {
  return new Alignment(horizontalBias, verticalBias);
}

export type ArrangementKind = 'start' | 'end' | 'center' | 'spaceBetween' | 'spaceAround' | 'spaceEvenly';

export class ArrangementImpl {
  constructor(
    readonly kind: ArrangementKind,
    readonly spacing: Dp = 0,
  ) {}

  toFlex(): { justifyContent: ViewStyle['justifyContent']; gap?: number } {
    const justifyContent: ViewStyle['justifyContent'] = (
      {
        start: 'flex-start',
        end: 'flex-end',
        center: 'center',
        spaceBetween: 'space-between',
        spaceAround: 'space-around',
        spaceEvenly: 'space-evenly',
      } as const
    )[this.kind];
    return this.spacing ? { justifyContent, gap: this.spacing } : { justifyContent };
  }
}

export type Arrangement = ArrangementImpl;

export const Arrangement = {
  Start: new ArrangementImpl('start'),
  End: new ArrangementImpl('end'),
  Top: new ArrangementImpl('start'),
  Bottom: new ArrangementImpl('end'),
  Center: new ArrangementImpl('center'),
  SpaceBetween: new ArrangementImpl('spaceBetween'),
  SpaceAround: new ArrangementImpl('spaceAround'),
  SpaceEvenly: new ArrangementImpl('spaceEvenly'),
  /** `Arrangement.spacedBy(8.dp)` / `spacedBy(8.dp, Alignment.CenterHorizontally)` */
  spacedBy(space: Dp, alignment?: Alignment): ArrangementImpl {
    const bias = alignment ? (alignment.horizontalBias ?? alignment.verticalBias ?? -1) : -1;
    return new ArrangementImpl(bias < 0 ? 'start' : bias > 0 ? 'end' : 'center', space);
  },
};

export class PaddingValues {
  constructor(
    readonly start: Dp = 0,
    readonly top: Dp = 0,
    readonly end: Dp = 0,
    readonly bottom: Dp = 0,
  ) {}

  calculateTopPadding(): Dp {
    return this.top;
  }

  calculateBottomPadding(): Dp {
    return this.bottom;
  }

  calculateStartPadding(): Dp {
    return this.start;
  }

  calculateEndPadding(): Dp {
    return this.end;
  }
}

/**
 * `PaddingValues(16.dp)` -> `PaddingValues.all(16)`
 * `PaddingValues(horizontal = 16.dp, vertical = 8.dp)` -> `paddingValues({ horizontal: 16, vertical: 8 })`
 * `PaddingValues(start = 1.dp, top = 2.dp)` -> `paddingValues({ start: 1, top: 2 })`
 */
export function paddingValues(p: number | PaddingSpec): PaddingValues {
  if (typeof p === 'number') return new PaddingValues(p, p, p, p);
  return new PaddingValues(
    p.start ?? p.horizontal ?? p.all ?? 0,
    p.top ?? p.vertical ?? p.all ?? 0,
    p.end ?? p.horizontal ?? p.all ?? 0,
    p.bottom ?? p.vertical ?? p.all ?? 0,
  );
}

export interface PaddingSpec {
  all?: Dp;
  horizontal?: Dp;
  vertical?: Dp;
  start?: Dp;
  top?: Dp;
  end?: Dp;
  bottom?: Dp;
}
