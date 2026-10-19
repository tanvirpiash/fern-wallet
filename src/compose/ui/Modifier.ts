/**
 * `androidx.compose.ui.Modifier` — an immutable, ordered chain of elements, resolved into nested React
 * Native views by `ModifiedView` (see `layout/ModifiedView.tsx`) following Compose's ordering semantics:
 *
 *   Modifier.padding(16.dp).background(c)   -> margin 16, then background
 *   Modifier.background(c).padding(16.dp)   -> background, padding 16 inside it
 *
 * Usage is 1:1 with Kotlin (drop `.dp`):
 *   Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(UI.shapes.r4).clickable { … }
 *   -> Modifier.fillMaxWidth().padding({ horizontal: 16 }).clip(UI.shapes.r4).clickable(() => { … })
 *
 * Custom Kotlin `fun Modifier.foo(…): Modifier` extensions are added to `ModifierImpl.prototype` with
 * module augmentation in the file that defines them (see PORTING.md), keeping `.foo(…)` call syntax.
 */
import type { ReactNode } from 'react';
import type { Alignment } from './Alignment';
import type { PaddingSpec } from './Alignment';
import { PaddingValues } from './Alignment';
import type { Brush, ComposeColor, Dp, IntSize, Shape } from './graphics';
import type { DrawScope } from './DrawScope';

export interface ScrollStateLike {
  /** @internal set by the scroll container */
  attach(ref: unknown): void;
  /** @internal */
  onScroll(offset: number, maxOffset: number): void;
}

export interface LayoutCoordinates {
  readonly size: IntSize;
  positionInRoot(): { x: number; y: number };
  positionInWindow(): { x: number; y: number };
  positionInParent(): { x: number; y: number };
}

export type InsetsKind = 'statusBars' | 'navigationBars' | 'systemBars' | 'ime' | 'safeDrawing' | 'displayCutout';

export interface PointerInputScope {
  detectTapGestures(handlers: {
    onTap?: (offset: { x: number; y: number }) => void;
    onDoubleTap?: (offset: { x: number; y: number }) => void;
    onLongPress?: (offset: { x: number; y: number }) => void;
    onPress?: (offset: { x: number; y: number }) => void;
  }): void;
  detectHorizontalDragGestures(handlers: {
    onDragStart?: (offset: { x: number; y: number }) => void;
    onDragEnd?: () => void;
    onDragCancel?: () => void;
    onHorizontalDrag: (change: { position: { x: number; y: number } }, dragAmount: number) => void;
  }): void;
  detectVerticalDragGestures(handlers: {
    onDragStart?: (offset: { x: number; y: number }) => void;
    onDragEnd?: () => void;
    onDragCancel?: () => void;
    onVerticalDrag: (change: { position: { x: number; y: number } }, dragAmount: number) => void;
  }): void;
  detectDragGestures(handlers: {
    onDragStart?: (offset: { x: number; y: number }) => void;
    onDragEnd?: () => void;
    onDragCancel?: () => void;
    onDrag: (change: { position: { x: number; y: number } }, dragAmount: { x: number; y: number }) => void;
  }): void;
}

export interface GraphicsLayerSpec {
  alpha?: number;
  scaleX?: number;
  scaleY?: number;
  rotationZ?: number;
  translationX?: number;
  translationY?: number;
  shape?: Shape;
  clip?: boolean;
}

export type ModifierElement =
  | { t: 'padding'; start: Dp; top: Dp; end: Dp; bottom: Dp }
  | { t: 'insetsPadding'; kind: InsetsKind; sides?: ('top' | 'bottom' | 'start' | 'end')[] }
  | { t: 'size'; width?: Dp; height?: Dp }
  | { t: 'sizeIn'; minWidth?: Dp; minHeight?: Dp; maxWidth?: Dp; maxHeight?: Dp }
  | { t: 'fillMaxWidth'; fraction: number }
  | { t: 'fillMaxHeight'; fraction: number }
  | { t: 'wrapContent'; axis: 'width' | 'height' | 'both'; align?: Alignment }
  | { t: 'aspectRatio'; ratio: number }
  | { t: 'weight'; weight: number; fill: boolean }
  | { t: 'align'; alignment: Alignment }
  | { t: 'matchParentSize' }
  | { t: 'background'; color?: ComposeColor; brush?: Brush; shape?: Shape; alpha?: number }
  | { t: 'border'; width: Dp; color?: ComposeColor; brush?: Brush; shape?: Shape }
  | { t: 'clip'; shape: Shape }
  | { t: 'shadow'; elevation: Dp; shape?: Shape; clip?: boolean; color?: ComposeColor }
  | { t: 'alpha'; alpha: number }
  | { t: 'rotate'; degrees: number }
  | { t: 'scale'; scaleX: number; scaleY: number }
  | { t: 'offset'; x: Dp; y: Dp }
  | { t: 'graphicsLayer'; spec: GraphicsLayerSpec }
  | { t: 'zIndex'; zIndex: number }
  | {
      t: 'clickable';
      onClick: () => void;
      onLongClick?: () => void;
      onDoubleClick?: () => void;
      enabled: boolean;
      indication: boolean;
    }
  | { t: 'consumeClicks' }
  | { t: 'scroll'; axis: 'vertical' | 'horizontal'; state: ScrollStateLike; enabled: boolean; reverse: boolean }
  | { t: 'onSizeChanged'; cb: (size: IntSize) => void }
  | { t: 'onGloballyPositioned'; cb: (coords: LayoutCoordinates) => void }
  | { t: 'testTag'; tag: string }
  | { t: 'focusRequester'; requester: unknown }
  | { t: 'onFocusChanged'; cb: (state: { isFocused: boolean; hasFocus: boolean }) => void }
  | { t: 'pointerInput'; keys: unknown[]; block: (scope: PointerInputScope) => void }
  | { t: 'drawBehind'; draw: (scope: DrawScope) => void }
  | { t: 'drawWithContent'; draw: (scope: DrawScope) => void }
  | { t: 'overlay'; render: () => ReactNode };

export class ModifierImpl {
  constructor(readonly elements: readonly ModifierElement[] = []) {}

  /** @internal */
  with(el: ModifierElement): ModifierImpl {
    return new ModifierImpl([...this.elements, el]);
  }

  then(other: ModifierImpl): ModifierImpl {
    return other.elements.length === 0 ? this : new ModifierImpl([...this.elements, ...other.elements]);
  }

  // ------------------------------------------------ padding & insets

  /** `padding(16.dp)` / `padding(horizontal = …, vertical = …)` / `padding(start=…, top=…, end=…, bottom=…)` / `padding(paddingValues)` */
  padding(p: Dp | PaddingSpec | PaddingValues): ModifierImpl {
    if (p instanceof PaddingValues)
      return this.with({ t: 'padding', start: p.start, top: p.top, end: p.end, bottom: p.bottom });
    if (typeof p === 'number') return this.with({ t: 'padding', start: p, top: p, end: p, bottom: p });
    return this.with({
      t: 'padding',
      start: p.start ?? p.horizontal ?? p.all ?? 0,
      top: p.top ?? p.vertical ?? p.all ?? 0,
      end: p.end ?? p.horizontal ?? p.all ?? 0,
      bottom: p.bottom ?? p.vertical ?? p.all ?? 0,
    });
  }

  statusBarsPadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'statusBars' });
  }

  navigationBarsPadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'navigationBars' });
  }

  systemBarsPadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'systemBars' });
  }

  imePadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'ime' });
  }

  safeDrawingPadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'safeDrawing' });
  }

  displayCutoutPadding(): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: 'displayCutout' });
  }

  /** `windowInsetsPadding(WindowInsets.statusBars.only(WindowInsetsSides.Top))` */
  windowInsetsPadding(insets: { kind: InsetsKind; sides?: ('top' | 'bottom' | 'start' | 'end')[] }): ModifierImpl {
    return this.with({ t: 'insetsPadding', kind: insets.kind, sides: insets.sides });
  }

  // ------------------------------------------------ size

  size(width: Dp, height: Dp = width): ModifierImpl {
    return this.with({ t: 'size', width, height });
  }

  requiredSize(width: Dp, height: Dp = width): ModifierImpl {
    return this.size(width, height);
  }

  width(width: Dp): ModifierImpl {
    return this.with({ t: 'size', width });
  }

  requiredWidth(width: Dp): ModifierImpl {
    return this.width(width);
  }

  height(height: Dp): ModifierImpl {
    return this.with({ t: 'size', height });
  }

  requiredHeight(height: Dp): ModifierImpl {
    return this.height(height);
  }

  sizeIn(p: { minWidth?: Dp; minHeight?: Dp; maxWidth?: Dp; maxHeight?: Dp }): ModifierImpl {
    return this.with({ t: 'sizeIn', ...p });
  }

  widthIn(min?: Dp, max?: Dp): ModifierImpl {
    return this.with({ t: 'sizeIn', minWidth: min, maxWidth: max });
  }

  heightIn(min?: Dp, max?: Dp): ModifierImpl {
    return this.with({ t: 'sizeIn', minHeight: min, maxHeight: max });
  }

  defaultMinSize(minWidth?: Dp, minHeight?: Dp): ModifierImpl {
    return this.with({ t: 'sizeIn', minWidth, minHeight });
  }

  fillMaxWidth(fraction = 1): ModifierImpl {
    return this.with({ t: 'fillMaxWidth', fraction });
  }

  fillMaxHeight(fraction = 1): ModifierImpl {
    return this.with({ t: 'fillMaxHeight', fraction });
  }

  fillMaxSize(fraction = 1): ModifierImpl {
    return this.with({ t: 'fillMaxWidth', fraction }).with({ t: 'fillMaxHeight', fraction });
  }

  wrapContentSize(align?: Alignment): ModifierImpl {
    return this.with({ t: 'wrapContent', axis: 'both', align });
  }

  wrapContentWidth(align?: Alignment): ModifierImpl {
    return this.with({ t: 'wrapContent', axis: 'width', align });
  }

  wrapContentHeight(align?: Alignment): ModifierImpl {
    return this.with({ t: 'wrapContent', axis: 'height', align });
  }

  aspectRatio(ratio: number): ModifierImpl {
    return this.with({ t: 'aspectRatio', ratio });
  }

  // ------------------------------------------------ parent data (RowScope/ColumnScope/BoxScope)

  /** RowScope/ColumnScope `Modifier.weight(1f)` */
  weight(weight: number, fill = true): ModifierImpl {
    return this.with({ t: 'weight', weight, fill });
  }

  /** BoxScope `align(Alignment.X)` / ColumnScope `align(Alignment.Horizontal)` / RowScope `align(Alignment.Vertical)` */
  align(alignment: Alignment): ModifierImpl {
    return this.with({ t: 'align', alignment });
  }

  /** BoxScope `matchParentSize()` */
  matchParentSize(): ModifierImpl {
    return this.with({ t: 'matchParentSize' });
  }

  // ------------------------------------------------ drawing

  /** `background(color, shape)` / `background(brush, shape, alpha)` */
  background(colorOrBrush: ComposeColor | Brush, shape?: Shape, alpha?: number): ModifierImpl {
    const isBrush = 'toCss' in colorOrBrush;
    return this.with({
      t: 'background',
      color: isBrush ? undefined : (colorOrBrush as ComposeColor),
      brush: isBrush ? (colorOrBrush as Brush) : undefined,
      shape,
      alpha,
    });
  }

  /** `border(width, color, shape)` / `border(width, brush, shape)` / `border(BorderStroke, shape)` */
  border(
    width: Dp | { width: Dp; brush: Brush | ComposeColor },
    colorOrBrush?: ComposeColor | Brush | Shape,
    shape?: Shape,
  ): ModifierImpl {
    if (typeof width !== 'number') {
      const stroke = width;
      const s = colorOrBrush as Shape | undefined;
      const isBrush = 'toCss' in stroke.brush;
      return this.with({
        t: 'border',
        width: stroke.width,
        color: isBrush ? undefined : (stroke.brush as ComposeColor),
        brush: isBrush ? (stroke.brush as Brush) : undefined,
        shape: s,
      });
    }
    const isBrush = colorOrBrush != null && 'toCss' in colorOrBrush;
    return this.with({
      t: 'border',
      width,
      color: isBrush ? undefined : (colorOrBrush as ComposeColor),
      brush: isBrush ? (colorOrBrush as Brush) : undefined,
      shape,
    });
  }

  clip(shape: Shape): ModifierImpl {
    return this.with({ t: 'clip', shape });
  }

  shadow(elevation: Dp, shape?: Shape, clip = elevation > 0, color?: ComposeColor): ModifierImpl {
    return this.with({ t: 'shadow', elevation, shape, clip, color });
  }

  alpha(alpha: number): ModifierImpl {
    return this.with({ t: 'alpha', alpha });
  }

  rotate(degrees: number): ModifierImpl {
    return this.with({ t: 'rotate', degrees });
  }

  scale(scaleX: number, scaleY: number = scaleX): ModifierImpl {
    return this.with({ t: 'scale', scaleX, scaleY });
  }

  /** `offset(x = 4.dp, y = 0.dp)` / `offset { IntOffset(x, y) }` (px) -> `offset(x, y)` in dp */
  offset(x: Dp = 0, y: Dp = 0): ModifierImpl {
    return this.with({ t: 'offset', x, y });
  }

  graphicsLayer(spec: GraphicsLayerSpec): ModifierImpl {
    return this.with({ t: 'graphicsLayer', spec });
  }

  zIndex(zIndex: number): ModifierImpl {
    return this.with({ t: 'zIndex', zIndex });
  }

  drawBehind(draw: (scope: DrawScope) => void): ModifierImpl {
    return this.with({ t: 'drawBehind', draw });
  }

  /** `drawWithContent { drawContent(); … }` — drawn on top of the content. */
  drawWithContent(draw: (scope: DrawScope) => void): ModifierImpl {
    return this.with({ t: 'drawWithContent', draw });
  }

  // ------------------------------------------------ input

  /** `clickable(enabled = true) { }` / `clickable(onClick = {}, enabled = …, indication = null)` */
  clickable(
    onClickOrOptions: (() => void) | { onClick: () => void; enabled?: boolean; indication?: boolean | null },
    enabled = true,
  ): ModifierImpl {
    if (typeof onClickOrOptions === 'function') {
      return this.with({ t: 'clickable', onClick: onClickOrOptions, enabled, indication: true });
    }
    return this.with({
      t: 'clickable',
      onClick: onClickOrOptions.onClick,
      enabled: onClickOrOptions.enabled ?? true,
      indication: onClickOrOptions.indication !== null && onClickOrOptions.indication !== false,
    });
  }

  combinedClickable(p: {
    onClick: () => void;
    onLongClick?: () => void;
    onDoubleClick?: () => void;
    enabled?: boolean;
    indication?: boolean | null;
  }): ModifierImpl {
    return this.with({
      t: 'clickable',
      onClick: p.onClick,
      onLongClick: p.onLongClick,
      onDoubleClick: p.onDoubleClick,
      enabled: p.enabled ?? true,
      indication: p.indication !== null && p.indication !== false,
    });
  }

  /** `selectable(selected, onClick)` / `toggleable(value, onValueChange)` */
  selectable(_selected: boolean, onClick: () => void, enabled = true): ModifierImpl {
    return this.clickable(onClick, enabled);
  }

  toggleable(value: boolean, onValueChange: (v: boolean) => void, enabled = true): ModifierImpl {
    return this.clickable(() => onValueChange(!value), enabled);
  }

  verticalScroll(state: ScrollStateLike, enabled = true, reverseScrolling = false): ModifierImpl {
    return this.with({ t: 'scroll', axis: 'vertical', state, enabled, reverse: reverseScrolling });
  }

  horizontalScroll(state: ScrollStateLike, enabled = true, reverseScrolling = false): ModifierImpl {
    return this.with({ t: 'scroll', axis: 'horizontal', state, enabled, reverse: reverseScrolling });
  }

  pointerInput(keys: unknown | unknown[], block: (scope: PointerInputScope) => void): ModifierImpl {
    return this.with({ t: 'pointerInput', keys: Array.isArray(keys) ? keys : [keys], block });
  }

  // ------------------------------------------------ layout callbacks & semantics

  onSizeChanged(cb: (size: IntSize) => void): ModifierImpl {
    return this.with({ t: 'onSizeChanged', cb });
  }

  onGloballyPositioned(cb: (coords: LayoutCoordinates) => void): ModifierImpl {
    return this.with({ t: 'onGloballyPositioned', cb });
  }

  testTag(tag: string): ModifierImpl {
    return this.with({ t: 'testTag', tag });
  }

  semantics(_props?: unknown): ModifierImpl {
    return this;
  }

  focusRequester(requester: unknown): ModifierImpl {
    return this.with({ t: 'focusRequester', requester });
  }

  onFocusChanged(cb: (state: { isFocused: boolean; hasFocus: boolean }) => void): ModifierImpl {
    return this.with({ t: 'onFocusChanged', cb });
  }

  /** Escape hatch: render extra absolutely-positioned content on top of this node. */
  overlay(render: () => ReactNode): ModifierImpl {
    return this.with({ t: 'overlay', render });
  }

  // ------------------------------------------------ helpers used across the codebase

  /** Kotlin `Modifier.then(if (cond) Modifier.x() else Modifier)` helper */
  thenIfElement(condition: boolean, block: (m: ModifierImpl) => ModifierImpl): ModifierImpl {
    return condition ? block(this) : this;
  }

  /** @internal */
  find<T extends ModifierElement['t']>(t: T): Extract<ModifierElement, { t: T }> | undefined {
    for (let i = this.elements.length - 1; i >= 0; i--) {
      const el = this.elements[i];
      if (el.t === t) return el as Extract<ModifierElement, { t: T }>;
    }
    return undefined;
  }
}

export type Modifier = ModifierImpl;

/** The empty `Modifier` companion object — start every chain from it. */
export const Modifier: ModifierImpl = new ModifierImpl();
